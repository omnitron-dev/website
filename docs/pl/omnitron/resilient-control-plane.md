---
id: "pl/omnitron/resilient-control-plane"
slug: "/pl/docs/omnitron/resilient-control-plane"
title: "Odporna płaszczyzna sterowania"
description: "Docelowa architektura dla środowisk, zweryfikowanej promocji, rozmieszczania, odzyskiwania, skalowania oraz delegowanych operacji infrastrukturalnych."
locale: "pl"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Odporna płaszczyzna sterowania {#resilient-control-plane}

Omnitron powinien przekładać intencję operacyjną na zweryfikowany stan infrastruktury.
Programista, operator, inżynier bezpieczeństwa lub agent wybiera docelowy rezultat oraz
dozwolone ograniczenia. Platforma odpowiada za planowanie, dopuszczanie (admission),
wykonanie, odzyskiwanie oraz dowody wykonania. Dodanie wygodnego przycisku wokół
nieśledzonego polecenia powłoki nie spełnia tego kontraktu.

:::info{title="Status projektu — 31 października 2026"}
Jest to docelowa architektura oraz kontrakt akceptacyjny implementacji.
[Obszar roboczy topologii](./topology.md) implementuje obserwację, przenośne szkice
stanu docelowego, walidację oraz trwałą akceptację. Istniejąca weryfikacja wydań,
rezydentne zarządzanie procesami, wykonywanie przez Xec oraz monitoring stanowią
fundamenty gotowe do ponownego użycia.

Automatyczne rozmieszczanie w skali całej floty, dopuszczone migracje topologii,
delegowane wykonywanie przez agentów oraz stanowe przełączanie awaryjne (failover)
nie są zaimplementowane w tym obszarze roboczym. Poniższe modele i polityki określają
kierunek ich rozwoju; nie są to nowe opcje konfiguracyjne, które można już włączyć
w `omnitron.config.ts`.
:::

## Jeden cykl życia, jawna odpowiedzialność {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

Pętla uzgadniania (reconciliation loop) jest sterowana zdarzeniami i wspierana
ograniczoną czasowo okresową naprawą inwentarza. Pominięte zdarzenie może opóźnić
osiągnięcie spójności, ale nie może trwale ukryć dryfu konfiguracji. Zdarzenia
wybudzają kontroler; autorytatywny stan oraz dziennik operacji decydują o tym,
co kontroler może zrobić.

Każda mutacja przechodzi przez ten sam cykl życia. Adaptery domenowe określają,
co oznaczają wykonanie i weryfikacja. Restart procesu, promocja bazy PostgreSQL
oraz zmiana trasy współdzielą autoryzację, rejestrowanie w dzienniku oraz
obserwowalność; nie współdzielą natomiast fikcyjnego, uniwersalnego wycofywania zmian.

| Warstwa | Odpowiada za | Nie może duplikować |
| --- | --- | --- |
| Kysera | Transakcje bazodanowe, mechanizmy zapytań i narzędzia migracji | Rozmieszczania w infrastrukturze ani cyklu życia węzłów |
| Titan database | Integrację z aplikacją, cykl życia bazy danych, fasadę migracji oraz możliwości dostawcy | Drugiego silnika migracji |
| Titan core / Netron | Kontrakty, propagację podmiotów (principal), transport, cykl życia, diagnostykę oraz reużywalne planowanie zależności | Polityk projektu/środowiska |
| Titan PM | Lokalalne procesy, pule, nadzór, gotowość oraz przepływy pracy w ramach procesu | Szeregowania we flocie ani przełączania awaryjnego danych |
| Opcjonalny mechanizm trwałych przepływów pracy | Utrwalone przejścia operacji, uzgadnianie efektów, anulowanie oraz kontrakty kompensacji | Specyficznego dla dostawcy zarządzania SSH, SQL lub kontenerami |
| Xec | Wykonywanie lokalne/zdalne, SSH, strumieniowanie, skrypty i anulowanie | Dopuszczania wdrożeń ani polityki uprawnień |
| Omnitron | Intencję środowiska, zasoby, rozmieszczanie, dopuszczanie wydań, politykę napraw, adaptery oraz modele odczytu dla operatorów | Kolejnego nadzorcy procesów, stosu SSH ani generycznego silnika ról |
| Prism / Console / CLI | Dostępną interakcję, przegląd, postęp oraz dowody wykonania | Niezależnego szeregowania ani decyzji autoryzacyjnych |
| Aplikacja | Deklaracje obciążeń/zasobów, gotowość, odzyskiwanie domenowe oraz kontrakty kompatybilności | Prywatnych frameworków wdrożeniowych ani ponawiania prób |

Opcjonalne możliwości powinny pozostać niezależnie importowalne. Podstawowy lokalny
demon nie powinien wymagać usługi konsensusu, SDK agenta, konta chmurowego ani
środowiska uruchomieniowego kontenerów. Nieobsługiwane możliwości są wykrywalne
i powodują precyzyjne odrzucenie planu.

## Audyt istniejących fundamentów {#audit-of-the-existing-foundations}

Poniższe ustalenia wyznaczają kolejność implementacji, a nie budowę równoległej platformy zastępczej.

| Istniejąca implementacja | Ponowne użycie | Granica do domknięcia przed autonomicznym wykonaniem |
| --- | --- | --- |
| Manifesty wydań, bramki, `verifiedOn`, atestacje i sumy kontrolne artefaktów | Promowanie zweryfikowanych, niezmiennych artefaktów | Atestowanie pełnej kombinacji rozmieszczenia i środowiska uruchomieniowego; obecna atestacja na węźle celowo odrzuca pokrycie wielowęzłowe, którego nie zmierzyła |
| Rezydentny właściciel i przekazanie backendu | Utrzymanie procesów aplikacji przy życiu podczas wymiany backendu | Lokalna izolacja (fencing) po stronie właściciela nie stanowi dowodu, że utracony zdalny serwer przestał zapisywać |
| Wdrażanie stosów i dzierżawy wykonania na węźle | Serializacja istniejących efektów wdrożenia na hoście | Starsza tożsamość `project/deployed/app` oraz konfiguracja węzła na poziomie projektu nie potrafią odizolować dowolnych stosów/alokacji na jednym hoście |
| Pule Titan PM | Lokalna współbieżność, wycofywanie czasowe (backoff) i kondycja | Pule na hoście nie decydują o pojemności floty ani o rozmieszczeniu w domenach awarii |
| Przepływy pracy Titan PM | Etapy, kolejność zależności i kompensacja | Stan wykonania znajduje się w pamięci; nie jest to trwały dziennik odzyskiwania |
| Wykonywanie potoków (pipeline) | Zrecenzowane rewizje, ograniczone wyjście, anulowanie i raportowanie przerwanych uruchomień | Przerwane efekty zewnętrzne nie są automatycznie odtwarzalne |
| Magazyn stanu SQLite i skrzynki wychodzące telemetrii | Lokalna trwałość i niezależnie potwierdzane dostarczanie | Potwierdzenie telemetrii nie jest ani kworum płaszczyzny sterowania, ani dowodem odzyskania bazy danych obciążenia |
| Dzierżawa klastra i synchronizacja konfiguracji | Epoki PostgreSQL, przekazanie przywództwa administratora oraz potwierdzone przez odbiorcę zatrzymania zarządzanych stosów i odzyskiwanie zachowanych aplikacji | Każdy dodatkowy efekt wymaga dopuszczenia przez właściciela danego zasobu. Dystrybucja konfiguracji i historii poleceń ma odrębne wymagania. |
| Istniejące role i `@omnitron-dev/access` | Współdzielona hierarchia ról i dopasowywanie uprawnień | Delegowanie o zakresie ograniczonym do zasobu, bieżące budżety oraz uprawnienia na poziomie pojedynczego kroku wymagają egzekwowania; same nazwy ról ich nie zapewniają |

Istotne granice w kodzie źródłowym to `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
oraz `packages/titan-pm/src/process-workflow.ts`.

Obecna ścieżka zdalnego zatrzymywania również wymaga kontraktu cyklu życia potwierdzonego
przez węzeł: rozłączenie węzła równorzędnego (peer) mastera lub wyczyszczenie jego
lokalnego stanu nie może być uznawane za zatrzymanie procesów zdalnych. Żadna
automatyczna migracja nie może zależeć od takiego skrótu. Wszystkie zaakceptowane
edycje stanu docelowego są odizolowane od konfiguracji wykonywalnej do czasu, gdy
ścieżka wykonania spełni te granice.

## Model zasobów {#resource-model}

Należy używać jednego kanonicznego modelu środowiska. Istniejące stosy stają się jego
warstwą kompatybilności; nie utrzymuj obok menedżera stosów niezwiązanego harmonogramu
środowisk.

| Zasób | Stabilna tożsamość i znaczenie |
| --- | --- |
| Projekt | Granica własności; wyświetlane nazwy mogą się zmieniać bez zmiany tożsamości |
| Środowisko | `dev`, `test`, `stage`, `prod` lub inna nazwa; polityka wydań, limity (quotas), powiązania oraz cele dostępności |
| Obciążenie (Workload) | Logiczna aplikacja/usługa, referencja artefaktu, adapter środowiska uruchomieniowego, zasoby, gotowość oraz kontrakt stanu |
| Replika / alokacja | Konkretna rewizja obciążenia umieszczona na wcieleniu węzła (node incarnation) z rezerwacjami zasobów |
| Węzeł | Zarejestrowana tożsamość maszyny, bieżące wcielenie, zweryfikowane możliwości oraz zmierzona pojemność; jej adres jest wymienny |
| Pula węzłów | Kwalifikujące się zasoby, domeny awarii, polityka rezerwy, granice zaufania oraz budżet pozyskiwania |
| Powiązanie usługi (Service binding) | Logiczna relacja konsument/dostawca rozwiązywana w trakcie wykonania do rzeczywistych punktów końcowych i referencji sekretów |
| Zasób danych | Tożsamość magazynu danych, własność replikacji/kopii zapasowych, dowody odzyskiwania, RPO i RTO |
| Trasa (Route) | Relacja ruchu lub publikacji, strategia aktualizacji oraz warunki gotowości |
| Operacja | Trwała próba realizacji zrecenzowanego planu, wraz z krokami, potwierdzeniami i stanem odzyskiwania |

Identyfikator węzła, wcielenie węzła, identyfikator obciążenia, gniazdo repliki (replica slot)
oraz PID procesu są rozłączne. Ponowne użycie adresu IP nie może powodować dziedziczenia
uprawnień wykonawczych ani tożsamości zapisującego po martwym serwerze. Zastępczy
węzeł rejestruje się jako nowe wcielenie i jest weryfikowany przed dopuszczeniem.

Stan pożądany (desired), dopuszczony (admitted) i obserwowany (observed) są odrębnymi rewizjami:

- **Pożądany (Desired)** opisuje stan docelowy zaakceptowany przez autoryzowanego aktora.
- **Dopuszczony (Admitted)** identyfikuje dokładny plan, zestaw artefaktów, rewizję
  polityki oraz rezerwacje zasobów uprawnione do wywoływania efektów.
- **Obserwowany (Observed)** zawiera dowody pochodzące od właściciela/środowiska
  uruchomieniowego, czas obserwacji oraz świeżość danych. Brak dowodów to `unknown`,
  a nie zero, stan zdrowy czy zatrzymany.

Każdy zasób ma jawną własność pól. Intencja zarządzana w Git nie może być po cichu
nadpisywana przez Console ani przez agenta. Console może zaproponować do niej zmianę
albo operować na polach przypisanych do polityki uruchomieniowej. Konflikty rozstrzyga
etap dopuszczania (admission), zamiast polegać na tym, który kontroler zapisał jako ostatni.

## Od laptopa do produkcji {#from-a-laptop-to-production}

Środowisko deweloperskie korzysta z lokalnych źródeł i szybkiej pętli zwrotnej.
Środowiska test/stage/prod konsumują niezmienne wydania zgodnie z polityką środowiska.
Promocja na produkcję odwołuje się do tej samej zweryfikowanej tożsamości artefaktu,
zamiast budować na nowo z bieżącego drzewa roboczego programisty. Należy ponownie
wykorzystać istniejące kontrakty [manifestu wydania i weryfikacji](./releases.md).

Zestaw artefaktów musi identyfikować rewizje źródeł, blokadę zależności (dependency lock),
platformę/architekturę, kompatybilność środowiska uruchomieniowego, artefakty aplikacji,
zestaw migracji oraz schemat konfiguracji. Sekrety pozostają wersjonowanymi referencjami.
Rotacja sekretu lub zmiana polityki może unieważnić oczekujący plan bez ujawniania
wartości sekretów w jego skrócie (digest) ani w interfejsie użytkownika.

Statyczne frontendy wymagają jawnego wyboru: konfiguracji w czasie wykonania z jednym
niezmiennym pakietem (bundle) albo osobno budowanych i atestowanych wariantów w ramach
jednego manifestu wydania. Pakiet testowy z wbudowanymi na stałe punktami końcowymi
nie może być uznawany za bajtowo identyczny z innym pakietem produkcyjnym. Budowania
wieloarchitekturowe podobnie przechowują odrębne sumy kontrolne w tym samym wydaniu.

Promocja przebiega przez bramki specyficzne dla środowiska: weryfikację artefaktów,
pojemność, kompatybilność danych, gotowość kandydata, testy dymne (smoke tests) oraz
sprawdzenia ruchu. Wynik z jednego węzła nie może poświadczać każdej repliki. Należy
utrwalać dokładne pomiary oraz warunki świeżości użyte do dopuszczenia kolejnego środowiska.

Migracje schematu należy uruchamiać jednokrotnie w ramach istniejącego kontraktu
koordynacji Titan database/Kysera, a nie raz na każdą replikę. Preferowane są zmiany
typu expand/contract, które pozwalają starszym i nowym rewizjom aplikacji działać
równolegle. Wycofanie wydania musi jawnie oceniać kompatybilność schematu i danych;
zmiana dowiązania symbolicznego aplikacji nie cofnie nieodwracalnej migracji.

## Rozmieszczanie obciążeń i pojemność rezerwowa {#placement-and-reserve-capacity}

Oddziel ocenę dopuszczalności od tworzenia rankingu. Słabo obciążona, ale niekompatybilna
maszyna nie jest kandydatem. To rozróżnienie występuje również w [modelu szeregowania Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works):
praca logiczna i alokacje węzłów są rozdzielone, ograniczenia kandydatów poprzedzają punktację,
a współbieżne plany wymagają weryfikacji konfliktów przy dopuszczaniu.

Weryfikacja dopuszczalności obejmuje:

- Uprawnienia środowiska/puli, tożsamość i inkarnację węzła, stan konserwacji/kwarantanny.
- System operacyjny, architekturę, wersję środowiska uruchomieniowego oraz wymagane możliwości wykonania, pamięci masowej i sieci.
- CPU, pamięć, dysk, I/O oraz inne zadeklarowane zasoby, z uwzględnieniem aktywnych rezerwacji.
- Osiągalność wymaganych usług, lokalność danych oraz ograniczenia podłączania pamięci masowej.
- Rozproszenie między domenami awarii, reguły antykolokacji (anti-affinity), wymaganą kolokację, porty oraz budżet dostępności.
- Odpowiednio aktualne dowody dotyczące pojemności i kondycji; brak pomiarów nie oznacza stanu bezczynności.

Szereguj wyłącznie dopuszczalnych kandydatów, stosując wersjonowaną, deterministyczną politykę.
Uwzględniaj efektywny zapas zasobów, presję na zasoby, lokalność, rozproszenie między domenami awarii,
przewidywany koszt uruchomienia oraz koszt operacyjny. Udostępniaj w planie każdą składową oceny
oraz każde odrzucone ograniczenie. Stabilne rozstrzyganie remisów zapobiega nieuzasadnionemu
przenoszeniu obciążeń między równoważnymi węzłami.

Rozliczanie zasobów musi odróżniać zarządzane rezerwacje od niezarządzanego obciążenia.
Nie odejmuj jednocześnie rezerwacji i bieżącego zużycia dla tego samego obciążenia dwukrotnie.
Zarezerwuj zapas dla systemu operacyjnego i uwzględnij tymczasowe nakładanie się zasobów podczas
wdrażania nowej wersji. Odświeżaj zmierzone obciążenie niezarządzane i odrzucaj nieaktualne plany
przed zatwierdzeniem rezerwacji w autorytatywnym magazynie stanu.

Samo procentowe użycie CPU nie wystarcza: 90% przy różnej liczbie rdzeni nie oznacza tej samej
pojemności, a usługi ograniczonej pamięcią nie można rozmieścić tylko dlatego, że CPU jest wolne.
Odróżniaj twarde egzekwowanie limitów od rozliczania doradczego. Węzeł pozbawiony wymaganej
możliwości izolacji lub egzekwowania limitów zasobów nie może hostować obciążenia, którego polityka
wymaga takiej gwarancji.

Węzły ciepłej rezerwy są zarejestrowane, uwierzytelnione, sprawne, kompatybilne i uwzględnione
w inwentarzu przed wystąpieniem incydentu. Zimne lub nieosiągalne maszyny nie stanowią pojemności
gotowej do natychmiastowego użycia. Polityka puli odróżnia rezerwę awaryjną od zwykłej pojemności
skalowania i odnotowuje moment, w którym odtwarzanie zużywa tę rezerwę.

Jeśli żaden preferowany węzeł nie spełnia kryteriów, ograniczona polityka awaryjna może dopuścić
tymczasowe rozmieszczenie na innym kwalifikującym się węźle wraz z określonym czasem wygaśnięcia,
pułapem zasobów i zadaniem naprawczym. Nadal musi ono spełniać ograniczenia bezpieczeństwa, danych
oraz minimalnej dostępności. Nigdy po cichu nie eksmituj innej krytycznej usługi ani nie przekraczaj
jej przydziału, aby plan sprawiał wrażenie udanego.

## Odtwarzanie bez konkurujących właścicieli {#recovery-without-competing-owners}

Utrata RPC oznacza utratę obserwacji. Partycja sieciowa może pozostawić oryginalną aplikację nadal
obsługującą użytkowników lub zapisującą do swojej bazy danych. Uruchomienie zastępczego pojedynczego
pisarza wyłącznie na podstawie takiego sygnału jest niebezpieczne. Kubernetes dokumentuje to samo
zagrożenie tożsamości przy [wymuszonym usuwaniu nieosiągalnej instancji stanowej](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Sekwencja odtwarzania jest jawna:

1. Wykryj naruszenie SLO lub nieaktualną obserwację; sklasyfikuj awarię procesu, awarię hosta,
   awarię zależności, awarię płaszczyzny sterowania lub nieznany stan łączności.
2. Zastosuj wygładzanie drgań (debounce), wykładnicze opóźnianie (backoff) oraz współdzielony
   budżet błędów. Poddaj kwarantannie ulegającą awarii rewizję lub niesprawną zależność zamiast
   wielokrotnie przenosić każdą zależną aplikację.
3. Uzyskaj uprawnienia wymagane przez kontrakt stanu obciążenia. Tam, gdzie to konieczne, odetnij
   (fence) poprzedniego pisarza; samo wygaśnięcie dzierżawy kontrolera nie dowodzi, że jego
   proces lub zewnętrzny zapis ustał.
4. Wybierz spełniającą wymagania alokację zastępczą i dokonaj jej atomowej rezerwacji.
5. Zmaterializuj zweryfikowane artefakty i konfigurację. Odtwarzaj lub podłączaj dane wyłącznie
   przez właściwy adapter będący ich właścicielem oraz zadeklarowane przez niego dowody odtworzenia.
6. Uruchom obciążenie i zweryfikuj gotowość, tożsamość, zależności oraz spójność danych.
7. Opublikuj trasy i punkty końcowe, wygaś stary ruch tam, gdzie jest to osiągalne, i potwierdź zmianę.
8. Zarejestruj zaobserwowany wynik, zwolnij zbędne rezerwacje i zgłoś wszelkie zachowane zasoby
   lub nierozstrzygnięte efekty. Czyszczenie jest odrębną akcją podlegającą dopuszczeniu.

Stary węzeł powracający z partycji sieciowej trafia na kwarantannę w celu uzgodnienia stanu.
Nie może on odzyskać swojej dawnej alokacji ani uprawnień do zapisu tylko dlatego, że ma ten sam
adres. Unikaj automatycznych oscylacji powrotu (failback); przeniesienie z rozmieszczenia awaryjnego
do docelowej lokalizacji wymaga kolejnego planu oraz weryfikacji budżetu dostępności.

### Kontrakty stanu {#state-contracts}

| Klasa obciążenia | Wymagany dowód odtworzenia |
| --- | --- |
| Bezstanowa obsługa żądań | Zweryfikowany artefakt, gotowa replika, przynależność do routingu oraz obsługa żądań odporna na duplikaty |
| Worker kolejki / okresowy | Własność dzierżawy/roszczenia, semantyka potwierdzeń oraz idempotentność lub deduplikacja efektów |
| Pojedynczy pisarz | Dowód odcięcia (fencing) zaakceptowany przez organ zarządzający danymi/zasobami przed uruchomieniem kolejnego pisarza |
| Replikowana baza danych | Potwierdzona przez adapter kadencja/lider, pozycja replikacji, polityka kworum oraz odcięcie poprzedniego węzła głównego |
| Usługa odtwarzana z kopii zapasowej | Zweryfikowana kopia zapasowa/suma kontrolna, ukończenie odtwarzania, pozycja odtwarzania dziennika oraz jawnie zaakceptowana granica utraty danych |
| Stan lokalny węzła bez źródła odtwarzania | Rozmieszczenie zablokowane z podaniem precyzyjnej przyczyny braku danych |

RPO i RTO to zadeklarowane cele, a nie obietnice wywnioskowane na podstawie kondycji kontenera.
Mierz realnie osiągalne odtwarzanie w odniesieniu do tych celów. PostgreSQL, Redis, obiektowa
pamięć masowa oraz inne usługi stanowe zachowują własne protokoły odtwarzania. Nie zastępuj tych
protokołów ogólną kopią wolumenu i nie myl replikacji danych monitoringu z replikacją danych aplikacji.

## Skalowanie na właściwym poziomie {#scaling-at-the-correct-level}

Titan PM kontroluje lokalną współbieżność puli. Omnitron kontroluje alokacje we flocie oraz
zagregowaną pojemność obciążeń. Każda zmienna decyzyjna ma jednego właściciela. Polityka floty
ustala budżet workerów na alokację, dzięki czemu niezależne kontrolery lokalny i globalny nie
mogą wzajemnie zwielokrotniać swoich decyzji o skalowaniu.

Wykorzystuj zarówno sygnały obciążenia, jak i presję na zasoby: percentyle opóźnień, wiek i
głębokość kolejki, przepustowość, wysycenie pętli zdarzeń, koszt uruchomienia oraz budżet błędów.
Polityki ograniczają minimalną i maksymalną liczbę replik, tempo zmian, okna stabilizacji, czas
wyciszenia (cooldown) oraz całkowity koszt zasobów. Rosnąca kolejka spowodowana niedostępnością
bazy danych nie może uruchamiać nieograniczonej liczby workerów.

Nieznane lub nieaktualne metryki blokują skalowanie w dół. Czas rozgrzewania i gotowość decydują
o tym, czy nowa replika kwalifikuje się do pomiarów. Wiele sygnałów wymaga jawnych reguł łączenia.
Kubernetes HPA stanowi użyteczny [punkt odniesienia dla konserwatywnego podejścia do brakujących metryk i stabilizacji](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/);
Omnitron musi udostępniać własne dane wejściowe decyzji i limity zamiast ślepo kopiować wzór procentowy.

Oddziel skalowanie obciążeń od pozyskiwania węzłów. Najpierw wykorzystaj odpowiednią zarejestrowaną
pojemność, a następnie sięgnij po zatwierdzone rezerwy. Prowizjonowanie maszyn specyficzne dla
dostawcy jest opcjonalne i wymaga własnej polityki kosztów, poświadczeń oraz domen awarii. Obciążenia
bare-metal, wirtualne i kontenerowe pozostają możliwe do wyrażenia bez obowiązkowej integracji z chmurą.

## Trwałe operacje i dostępność płaszczyzny sterowania {#durable-operations-and-control-plane-availability}

Dziennik operacji rejestruje niezmienną intencję oraz każde przejście stanu. Minimalny rekord
zawiera identyfikatory operacji/kroków, aktora/delegację, identyfikatory i inkarnacje celów,
pożądaną generację, skróty artefaktów i argumentów, rewizję polityki, rezerwacje zasobów, epokę
uprawnień, termin (deadline), numer próby, oczekiwane efekty oraz kontrakt odtwarzania.

Zapisuj atomowo dopuszczenie, rezerwacje, stan operacji oraz wpis w skrzynce nadawczej (dispatch outbox).
Utraconą odpowiedź uzgadnia się po identyfikatorze operacji. Ponowienie dostarczenia na warstwie
transportowej może powtórzyć żądanie; trwałe potwierdzenie odbioru po stronie węzła pozwala odróżnić
je od nowego efektu. Nie obiecuj zewnętrznego wykonania dokładnie raz (exactly-once): adaptery
muszą albo deduplikować stabilny identyfikator efektu, albo ustalić jego dotychczasowy wynik przed
podjęciem kolejnej próby.

Przydatne stany operacji to `planned`, `admitted`, `executing`, `verifying`, `succeeded`,
`failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` oraz
`needs-intervention`. Przekroczenie terminu może skutkować stanem `unknown`. Anulowanie pozostaje
żądaniem do momentu, aż wykonawca potwierdzi, co zostało zatrzymane. Kompensacja jest osobną
operacją z własnymi potwierdzeniami i awariami; nie może działać współbieżnie z nierozstrzygniętym efektem.

Wykorzystaj ponownie i wyodrębnij istniejące mechanizmy przepływów pracy Titan do opcjonalnego
mechanizmu trwałego wykonywania w miarę wdrażania ich kontraktów przechowywania i uzgadniania.
Zachowaj kompatybilność istniejącej wewnątrzprocesowej fasady PM. Nie wprowadzaj kolejnego silnika
DAG w Omnitronie, kolejnego harmonogramu w Console ani deklaracji trwałego przepływu pracy opartej
w rzeczywistości na mapie w pamięci.

Magazyn uprawnień (authority store) obsługuje dwa jawne tryby:

| Tryb | Gwarancja i ograniczenie |
| --- | --- |
| Kontroler lokalny / pojedynczy | Transakcje SQLite oraz trwałe potwierdzenia po stronie jednego organu uprawnień; istniejące obciążenia przetrwają restart kontrolera, ale utrata maszyny z magazynem uprawnień wymaga odtworzenia z kopii |
| Kontroler HA | Jedna autorytatywna historia transakcyjna, dopuszczanie metodą compare-and-swap, monotoniczne epoki odcięcia (fencing) oraz certyfikowana semantyka przełączania awaryjnego; brak mutacji bez ważnych uprawnień |

Dostawca HA może wykorzystywać niezależnie utrzymywane wdrożenie PostgreSQL poprzez bazę danych
Titan/Kysera, jeśli jego konfiguracja replikacji i przełączania awaryjnego spełnia ten kontrakt.
Opcjonalny, sprawdzony dostawca oparty na konsensusie jest kolejną implementacją, a nie nową
obowiązkową zależnością. Nie buduj drugiego, uproszczonego algorytmu konsensusu wokół obecnej
klasy elekcji. Możliwości magazynu muszą zostać zweryfikowane, a nie wywnioskowane z nazwy produktu.
[Udokumentowane gwarancje etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) ilustrują,
dlaczego autorytatywne odczyty, zatwierdzone zapisy i asynchroniczne obserwacje (watches) stanowią
odmienne gwarancje.

Epoki wykonania są weryfikowane i utrwalane przez właściciela efektu. Ważny token JWT ani samo
przekonanie kontrolera, że jest liderem, nie wystarczą. Wycofanie stanu na węźle, odtworzenie
magazynu uprawnień oraz ponowna rejestracja węzła wymagają jawnego uzgodnienia inkarnacji i epoki.
Magazyn sterowania oraz jego ścieżka rozruchowa nie mogą zależeć wyłącznie od aplikacji, którą
niedostępny kontroler musiałby najpierw uruchomić.

## Bezpieczeństwo i parytet agentów {#security-and-agent-parity}

Rozszerz istniejący system ról i uprawnień; nie dodawaj listy dozwolonych (allowlist) przeznaczonej
wyłącznie dla agentów. Zakres zasobów obejmuje organizację/projekt, środowisko, obciążenie, pulę
węzłów, zasób danych oraz operację. Uprawnienia rozróżniają odczyt, projektowanie, dopuszczanie,
wykonywanie, anulowanie, promowanie, drenowanie, zmianę polityki oraz niszczenie zachowanych zasobów.

Efektywne uprawnienia agenta stanowią część wspólną bieżących praw jego właściciela, delegacji,
zakresu konkretnego uruchomienia, czasu wygaśnięcia, budżetów oraz polityki. Zatwierdzenie spełnia
wymagany warunek akceptacji; nie nadaje jednak brakującego uprawnienia. Ponownie weryfikuj uprawnienia
podczas dopuszczania oraz przy każdym uprzywilejowanym efekcie. Odwołanie blokuje przyszłe efekty i
uruchamia zadeklarowaną politykę ograniczania (containment) dla prac już wykonywanych. Zobacz [operacje delegowane](./agents.md).

Węzeł rejestruje się przy użyciu tożsamości maszyny oraz zweryfikowanej relacji zaufania. Powiąż
tożsamość transportową z identyfikatorem węzła nadawcy; uwierzytelniaj komunikaty elekcji i sterowania;
ograniczaj krótkotrwałe poświadczenia wykonania do odbiorcy (audience), zasobów, operacji i epoki.
Zastąp poleganie na anonimowych oświadczeniach członkostwa oraz szeroko reużywalnych sekretach
podpisujących węzłów przed wprowadzeniem automatyzacji HA.

Plany ujawniają efekty oraz identyfikatory zasobów bez wartości sekretów. Sekrety są rozwiązywane
przez uprzywilejowanego brokera w trakcie wykonania i wymazywane z logów, potwierdzeń oraz eksportów.
Dowolna operacja SSH lub skryptowa niesie uprawnienia systemu operacyjnego przypisane do konta
docelowego; nie może odziedziczyć wąskiego uprawnienia „napraw jedną usługę” wyłącznie poprzez
opakowanie w wywołanie API.

Zapis intencji w audycie poprzedza efekty, a wynik następuje po weryfikacji. Przeszukiwalna kopia
audytu może być tymczasowo niedostępna, o ile trwały dziennik uprawnień rejestruje operację; awaria
autorytatywnego dziennika blokuje nowe efekty. Eksportuj audyt bezpieczeństwa do niezależnego ujścia
(sink) zgodnie z polityką retencji. Lokalna tabela typu append-only nie jest odporna na manipulacje
ze strony administratora hosta.

## Interakcja z produktem {#product-interaction}

Przestrzeń robocza środowiska w Console powinna stale pokazywać zakres, docelową generację oraz bieżący
stan zdrowia bez powielania dużych nagłówków. Należy udostępnić widoki logicznego obciążenia, fizycznego
rozmieszczenia, zależności danych oraz tras oparte na tym samym modelu zasobów. Style linii
oraz dowody w inspektorze rozróżniają relacje zadeklarowane, zaobserwowane i nieznane.

Wybranie środowiska wyświetla jego zweryfikowane wydanie, dostępność, obciążenie pojemności/rezerwy
oraz aktywne operacje. Edycja obciążenia otwiera kompaktowy inspektor dla
replik, wymagań zasobowych, środowiska uruchomieniowego, powiązań i polityk. Przeciągnięcie rozmieszczenia
tworzy projekt propozycji; wykonać może go wyłącznie zweryfikowany i dopuszczony plan.

Przegląd przedstawia wybrane i odrzucone węzły, różnice zasobów, ruch objęty zmianą,
wpływ na dostępność, wymagania dotyczące odzyskiwania danych oraz limity kompensacji. Wykonanie
pokazuje rzeczywisty postęp kroków, znaczniki czasu i potwierdzenia. Prace o nieznanym stanie pozostają widoczne wraz
z następną bezpieczną akcją diagnostyczną. Nie ma sztucznego wskaźnika procentowego dla operacji, której
czasu trwania nie można oszacować.

Należy stosować zarządzanie fokusem Prism/MUI, responsywne inspektory oraz polecenia klawiaturowe. Te same
semantyczne identyfikatory operacji i ustrukturyzowane błędy obsługują wyjście JSON w CLI oraz narzędzia agentów. Zapisane
widoki, skróty klawiaturowe i układ topologii są preferencjami użytkownika; nie modyfikują
infrastruktury. Zamiast odpytywać całą flotę osobno z każdego panelu, należy preferować przyrostowe aktualizacje zdarzeń oraz łączone odczyty inwentarza.

## Rozproszony ruch przychodzący i publikacja usług {#distributed-ingress-and-service-publication}

Model obsługuje bramy, usługi źródłowe, workery ochronne oraz kontrolery
publikacji jako zwykłe typowane obciążenia i relacje. Należy oddzielić warstwę brzegową ruchu
od warstwy brzegowej sterowania/publikacji: wydawca Onionbalance nie jest serwerem proxy HTTP na
ścieżce żądania. Jego [projekt](https://tpo.pages.torproject.net/onion-services/onionbalance/design/)
wyznacza granicę tego adaptera. Ochrona punktów wprowadzających Tor oraz wyzwanie proof-of-work w HTTP
to różne mechanizmy, o odmiennych metrykach i politykach.

Adaptery tras deklarują bezpieczną aktualizację/wycofanie, propagację oraz testy gotowości. Pojemność
rezerwowa i niezależne domeny awarii dotyczą również workerów ochronnych. Obciążenie ochronne
nie może zużywać ostatnich zasobów płaszczyzny sterowania ani po cichu omijać izolacji
usługi źródłowej. Każdy opcjonalny adapter zgłasza możliwości, które rzeczywiście implementuje.

## Bramki dostarczania {#delivery-gates}

| Etap | Wymagany rezultat przed włączeniem |
| --- | --- |
| Obserwacja i docelowa przestrzeń robocza | Dowody powiązane z węzłem; stany nieznane; zamknięte schematy; ochrona przed równoczesną edycją; brak niejawnej mutacji środowiska uruchomieniowego |
| Trwałe wykonanie | Wspólne jądro przepływów pracy, utrwalone kroki/outbox/potwierdzenia, jawna niepewność, własność efektów uwierzytelniona przez węzeł, nazwy bezpieczne dla alokacji oraz zdalny cykl życia o określonym zakresie |
| Bezstanowe rozmieszczanie i naprawa | Rezerwacje, aktualne dane o pojemności, domeny awarii, gotowość/trasowanie, odgrodzone wykonanie, ograniczone użycie rezerwy oraz odzyskiwanie po restarcie |
| Stanowe odzyskiwanie | Adaptery dla poszczególnych usług; przetestowane kopie zapasowe/replikacja; dowody RPO/RTO; odgradzanie starego piszącego; odmowa przy niewystarczających dowodach |
| Autorytet HA | Certyfikowana semantyka magazynu, testy rywalizacji wielu kontrolerów, trwałe epoki, obsługa partycji sieciowych oraz niezależny rozruch/przywracanie |
| Adaptacyjne skalowanie i pozyskiwanie zasobów | Ustabilizowana polityka wielosygnałowa, koordynacja budżetu lokalnego/globalnego, limity kosztów, bezpieczeństwo skalowania w dół oraz wyjaśnialne decyzje |

Domyślnym trybem powinna być obserwacja oraz przeglądane plany. Ograniczone działania automatyczne dla danego
środowiska należy włączać dopiero po przejściu odpowiedniej bramki przez dany adapter i politykę.
Nieobsługiwana operacja pozostaje jawną odmową z powodu braku możliwości, a nie niekompletnym
„udanym” wdrożeniem.

Macierz weryfikacji musi obejmować utracone żądania/odpowiedzi, zduplikowane dostarczenia,
awarię przed/po zatwierdzeniu, wymianę węzła pod tym samym adresem, partycje sieciowe i nieaktualnych
liderów, rozbieżność zegarów, zapełnione dyski, wygasłe/cofnięte uprawnienia, przestarzałe metryki, konflikty portów,
równoczesne rezerwacje, wadliwe artefakty, nieudane migracje, opóźnione procedury obsługi, nieudaną
kompensację oraz powrót starego piszącego. Należy przetestować te same scenariusze przez CLI i
Console oraz udowodnić, że niepowiązane aplikacje pozostają uruchomione podczas aktualizacji płaszczyzny sterowania.

Początkowa implementacja nadaje się do wydania, gdy jej deklarowany zestaw możliwości jest zweryfikowany,
nieobsługiwane przypadki są jawnie określone, a procedury odzyskiwania odtwarzają zapisane
dowody. Jakość przemysłowa to siła i przejrzystość tych gwarancji, a nie
liczba kontrolek czy adapterów udostępnionych naraz.

## Audyt i projekt wdrożeń wieloprojektowych {#multi-project-deployment-audit-and-design}

Płaszczyzna sterowania wykorzystuje rejestrację projektu do określania własności, stos dla docelowego środowiska, skrót manifestu dla artefaktu oraz tożsamość węzła i epokę właściciela na potrzeby wykonania. Operatorzy i agenci korzystają z tych samych uwierzytelnionych metod Netron. Cel może gościć wiele projektów. Współdzielona infrastruktura wymaga jawnie określonego właściciela i konsumentów.

| Granica | Zaimplementowane zachowanie | Implikacja operacyjna |
| --- | --- | --- |
| Źródło i budowanie | Zgłoszone budowanie przypina rewizje projektu i SDK. Kontroler planuje osobne projekty w ograniczonej liczbie slotów. Każde zadanie posiada własne logi, mechanizm anulowania i katalog budowania. | Inny zespół może zgłosić budowanie w trakcie trwania innego. Zduplikowane zgłoszenie dla tego samego projektu wskazuje jego istniejące zadanie. |
| Przepustowość buildera | Zadania czekają w kolejności FIFO na kontrolerze z zajętymi slotami. Rekord zadania przetrwa wymianę kontrolera. | CLI i Console prezentują stany: w kolejce, uruchomione, zatrzymane, nieudane, przerwane oraz ukończone. Brak potwierdzenia ukończenia wymaga inspekcji. |
| Transport artefaktów | Budowanie na kontrolerze może publikować sprawdzone artefakty w skonfigurowanym magazynie zgodnym z S3 i zapisywać skrót indeksu. Pobranie weryfikuje pliki względem indeksu i dopuszcza manifest przed udostępnieniem wydania w katalogu docelowym. | Builder i kontroler wdrożeń muszą mieć dostęp do tego samego magazynu. Lokalny punkt końcowy MinIO na pętli zwrotnej na każdym hoście może wskazywać różne buckety. |
| Dopuszczenie na celu | Weryfikacja wydania i uruchomienie stosu współdzielą sprawdzenia źródła, bramek, środowiska uruchomieniowego i rozmieszczenia. Zamrożona aplikacja dostarcza własne SDK. | Środowisko testowe i produkcyjne mogą mieć różne rozmieszczenie. Przed zmianą procesów należy zdiagnozować brakujące bajty wydania, różnice w danych źródłowych i niezgodne środowisko uruchomieniowe. |
| Własność mutacji | Kontroler pozyskuje odnawialne dzierżawy wdrożeniowe dla objętych węzłów. Niejednoznaczne polecenie zdalne zachowuje swoje odgrodzenie wykonania mimo utraty połączenia. | Osobne węzły dopuszczają niezależnych piszących. Natywne mutacje na współdzielonym hoście są obecnie serializowane. Niezmienne wdrożenie może oczekiwać na zidentyfikowanego posiadacza, zwalniając wszystkie pozostałe dzierżawy celów. Przekroczenie limitu czasu wymaga obserwacji poprzedniej operacji. |
| Dane i wycofanie | Sumy kontrolne migracji, historia wdrożeń, dowody uruchomienia środowiska i gotowość aplikacji to osobne obserwacje. | Poprzedni zweryfikowany artefakt należy wdrożyć ponownie dopiero po sprawdzeniu jego zgodności danych. Migracja addytywna może przetrwać wycofanie. Starszy proces bez atestacji jest pokazywany jako niezaraportowany. |
| Nadzór | Właściciel rezydujący utrzymuje procesy aplikacji przy życiu podczas zgodnego przekazania backendu. Wymiana właściciela ma własny cykl życia i sprawdzenia możliwości. | Zespół aplikacyjny może wdrażać na zgodny węzeł, podczas gdy inny zespół kwalifikuje aktualizację platformy. Wymiana współdzielonego właściciela wymaga własnego, zatwierdzonego okna serwisowego. |

### Izolacja na współdzielonym hoście {#isolation-on-a-shared-host}

Węzeł odbierający przechowuje deklarację infrastruktury, zaobserwowany stan oraz poświadczenia usług dla każdego projektu i stosu. Obecne kontrolery żądają wyłącznie poświadczeń bazy danych, pamięci podręcznej i magazynu zadeklarowanych dla danego wdrożenia. Żądanie poświadczeń bez określonego zakresu jest odrzucane na węźle hostującym kilka alokacji. Nazwy kontenerów, nakładające się publikowane porty oraz współdzielone źródło montowania z uprawnieniami zapisu dla użytkownika kolidują z inną zarejestrowaną alokacją. Współdzielone montowania tylko do odczytu pozostają użyteczne. Zweryfikowana instancja infrastruktury o pojedynczym zakresie odziedziczona przy przekazaniu może nadal obsługiwać swój pierwotny stos.

Slot budowania izoluje planowanie, anulowanie oraz katalog budowania. Zarejestrowany kod projektu nadal wykonuje się na koncie systemowym buildera. Dla wzajemnie niezaufanych projektów należy używać oddzielnych builderów i zasobów testowych. Role operatorów kontrolera obejmują obecnie wszystkie zarejestrowane projekty. Prowizjonowanie węzła i zapisywalna infrastruktura nadal korzystają z dzierżawy na poziomie hosta. Zachowane odzyskiwanie aplikacji w przyłączonym klastrze ma osobne, podpisane operacje. Jego adapter wdrożeniowy wymaga odgrodzenia odbiorcy przed dopuszczeniem nowego zdalnego wydania.

### Wymagania dla niezależnych operacji na współdzielonym hoście {#requirements-for-independent-operations-on-a-shared-host}

Obecna wyłączna natywna dzierżawa zapisu chroni także operacje globalne dla hosta, takie jak prowizjonowanie usługi wykonawczej czy zmiana ruchu przychodzącego. Bezpieczne jej skrócenie wymaga, aby odbiorca udowodnił zbiór zapisu każdej mutacji. Sloty aplikacji i poświadczenia należą do projektu i stosu. Publikowany port należy do powiązanego adresu i protokołu. Migracja bazy danych należy do fizycznej bazy danych i przestrzeni nazw migracji. Współdzielona usługa systemowa lub wolumen ma jednego zadeklarowanego właściciela. Wiele kontrolerów musi pozyskiwać te zasoby w deterministycznej kolejności i ponownie weryfikować własność po stronie odbiorcy przed zastosowaniem mutacji.

Operacja wdrożenia powinna zachowywać swój uwierzytelniony podmiot inicjujący, projekt i stos, niezmienny manifest i poprzedni wybór, zaobserwowaną epokę właściciela, zbiór zasobów oraz potwierdzenia dla poszczególnych faz. Odzyskiwanie najpierw obserwuje każdy ukończony efekt. Worker może ponowić odczyt lub wysyłkę adresowaną treścią. Powtórzenie niepewnej migracji, zatrzymania procesu lub przełączenia ruchu wymaga uzgodnienia z usługą będącą właścicielem. Klienci mogą bezpiecznie ponownie połączyć się z tym samym identyfikatorem operacji.

Obecne budowanie uruchamia się na kontrolerze lub w jawnie skonfigurowanym natywnym builderze CI. Automatyczne kierowanie budowania do przyłączonego workera Linux wymaga zadeklarowanego środowiska budowania, polityki zaufania, limitów zasobów oraz przenośnej rewizji źródeł. Maszyny deweloperskie mogą być jedynym źródłem prywatnego commita. Worker musi zweryfikować dostarczoną rewizję Git oraz blokadę rejestru przed wykonaniem kodu projektu w swoim środowisku budowania. Działające poświadczenia aplikacji muszą pozostać poza tym środowiskiem.

### Scenariusze akceptacyjne {#acceptance-scenarios}

* Zgłoś dwa projekty, anuluj trzecie zadanie w kolejce i zaobserwuj niezależny postęp oraz stany wyjścia w CLI i Console.
* Wymień kontroler po zapisaniu końcowego manifestu, a przed dostarczeniem wyniku zadania. Odzyskaj wynik z manifestu. Jeśli manifest jest nieobecny, wykaż przerwanie.
* Spróbuj wykonać drugi zapis do zajętego celu. Zaraportuj posiadacza i zakres bez wydawania kolejnej mutacji. Wdrożenie na rozłączny cel może być kontynuowane.
* Zerwij łącze RPC po wysłaniu żądania zmieniającego stan, a przed otrzymaniem odpowiedzi. Zachowaj odgrodzenie, połącz się ponownie i sprawdź zarejestrowany efekt przed kontynuacją.
* Przetestuj przejścia w przód i w tył na rzeczywistym pliku wykonywalnym Node i ABI. Niezależnie zweryfikuj dopuszczony artefakt, gotowość aplikacji, rejestr migracji bazy danych oraz przywrócony ruch.
