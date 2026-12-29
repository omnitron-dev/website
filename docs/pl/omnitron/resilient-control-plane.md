---
id: "pl/omnitron/resilient-control-plane"
slug: "/pl/docs/omnitron/resilient-control-plane"
title: "Odporna płaszczyzna sterowania"
description: "Architektura docelowa dla środowisk, zweryfikowanej promocji, rozmieszczania, odzyskiwania, skalowania i delegowanych operacji infrastrukturalnych."
locale: "pl"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Odporna płaszczyzna sterowania {#resilient-control-plane}

Omnitron powinien przekształcać intencję operacyjną w zweryfikowany stan infrastruktury.
Programista, operator, inżynier bezpieczeństwa lub agent wybiera pożądany rezultat i
dozwolone ograniczenia. Platforma odpowiada za planowanie, dopuszczenie, wykonanie,
odzyskiwanie i dowody. Dodanie wygodnego przycisku opakowującego nieśledzone polecenie
powłoki nie spełnia tego kontraktu.

:::info{title="Status projektu — 31 października 2026"}
Jest to architektura docelowa i kontrakt akceptacji implementacji. [Obszar roboczy topologii](./topology.md)
realizuje obserwację, przenośne szkice stanu docelowego, walidację oraz trwałą akceptację.
Istniejąca weryfikacja wydań, własność procesów rezydentnych, wykonywanie w Xec oraz
monitorowanie stanowią fundamenty wielokrotnego użytku.

Automatyczne rozmieszczanie w skali całej floty, dopuszczone migracje topologii,
delegowane wykonywanie przez agentów oraz stanowe przełączanie awaryjne nie są
zaimplementowane przez ten obszar roboczy. Poniższe modele i polityki określają kierunek
ich rozwoju; nie są to nowe opcje konfiguracyjne, które można już włączyć w `omnitron.config.ts`.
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

Pętla uzgadniania jest sterowana zdarzeniami, z ograniczoną okresową naprawą zasobów.
Pominięte zdarzenie może opóźnić osiągnięcie zbieżności, ale nie może trwale ukryć
rozbieżności. Zdarzenia wybudzają kontroler; autorytatywny stan i dziennik operacji
decydują o tym, co może on zrobić.

Każda mutacja podlega temu samemu cyklowi życia. Adaptery domenowe określają, co oznaczają
wykonanie i weryfikacja. Restart procesu, promocja PostgreSQL i zmiana trasy współdzielą
autoryzację, rejestrowanie w dzienniku i obserwowalność; nie współdzielą natomiast fikcyjnego
uniwersalnego wycofywania zmian.

| Warstwa | Odpowiada za | Nie może duplikować |
| --- | --- | --- |
| Kysera | Transakcje bazodanowe, narzędzia zapytań i mechanizmy migracji | Rozmieszczanie infrastruktury ani cykl życia węzłów |
| Titan database | Integracja z aplikacją, cykl życia bazy danych, fasada migracji i możliwości dostawcy | Drugi silnik migracji |
| Titan core / Netron | Kontrakty, propagacja tożsamości mocodawcy, transport, cykl życia, diagnostyka i planowanie zależności wielokrotnego użytku | Polityki projektu lub środowiska |
| Titan PM | Procesy lokalne, pule, nadzór, gotowość i przepływy pracy w ramach procesu | Planowanie na poziomie floty ani przełączanie awaryjne danych |
| Opcjonalny mechanizm trwałych przepływów pracy | Utrwalone przejścia operacji, uzgadnianie efektów, kontrakty anulowania i kompensacji | Zarządzanie SSH, SQL lub kontenerami specyficzne dla dostawcy |
| Xec | Wykonywanie lokalne i zdalne, SSH, strumieniowanie, skrypty i anulowanie | Dopuszczenie wdrożeń ani polityka uprawnień |
| Omnitron | Intencja środowiskowa, zasoby, rozmieszczanie, dopuszczanie wydań, polityka napraw, adaptery i modele odczytu dla operatora | Kolejny nadzorca procesów, stos SSH ani ogólny silnik ról |
| Prism / Console / CLI | Dostępna interakcja, przegląd, postęp i dowody | Niezależne decyzje dotyczące planowania lub autoryzacji |
| Aplikacja | Deklaracje obciążeń i zasobów, gotowość, odzyskiwanie domenowe i kontrakty kompatybilności | Prywatne frameworki wdrożeniowe lub ponawiania prób |

Opcjonalne możliwości powinny pozostawać niezależnie importowalne. Podstawowy lokalny
demon nie powinien wymagać usługi konsensusu, SDK agenta, konta w chmurze ani
środowiska uruchomieniowego kontenerów. Nieobsługiwane możliwości są wykrywalne i
powodują precyzyjne odrzucenie planu.

## Audyt istniejących fundamentów {#audit-of-the-existing-foundations}

Te ustalenia determinują kolejność implementacji, a nie budowę równoległej platformy zastępczej.

| Istniejąca implementacja | Ponowne wykorzystanie | Granica do zamknięcia przed autonomicznym wykonaniem |
| --- | --- | --- |
| Manifesty wydań, bramki, `verifiedOn`, atestacje i sumy kontrolne artefaktów | Promowanie zweryfikowanych niezmiennych artefaktów | Atestowanie pełnej kombinacji rozmieszczenia i środowiska uruchomieniowego; obecna atestacja na węźle celowo odrzuca pokrycie wielowęzłowe, którego nie zmierzyła |
| Właściciel rezydentny i przekazanie backendu | Utrzymywanie procesów aplikacji przy życiu podczas wymiany backendu | Lokalne odgrodzenie (fencing) właściciela nie stanowi dowodu, że utracony serwer zdalny przestał zapisywać |
| Wdrażanie stosów i dzierżawy wykonania na węźle | Szeregowanie istniejących efektów wdrożeń na hoście | Starsza tożsamość `project/deployed/app` oraz konfiguracja węzła na poziomie projektu nie potrafią izolować dowolnych stosów i alokacji na jednym hoście |
| Pule Titan PM | Lokalna współbieżność, wycofywanie czasowe (backoff) i stan zdrowia | Pule hosta nie decydują o pojemności floty ani rozmieszczaniu względem domen awarii |
| Przepływy pracy Titan PM | Etapy, kolejność zależności i kompensacja | Stan wykonania znajduje się w pamięci; nie jest to trwały dziennik odzyskiwania |
| Wykonywanie potoków | Przejrzane rewizje, ograniczone wyjście, anulowanie i raportowanie przerwanych przebiegów | Przerwane efekty zewnętrzne nie są automatycznie odtwarzalne |
| Magazyn stanu SQLite i skrzynki wychodzące telemetrii | Lokalna trwałość i niezależnie potwierdzane dostarczanie | Potwierdzenie telemetrii nie jest ani kworum płaszczyzny sterowania, ani dowodem odzyskania bazy danych obciążenia |
| Dzierżawa klastra i synchronizacja konfiguracji | Epoki PostgreSQL, przekazywanie przywództwa administratora oraz weryfikowane przez odbiorcę zatrzymania zarządzanych stosów i odzyskiwanie zachowanych aplikacji | Każdy dodatkowy efekt wymaga dopuszczenia przez właściciela zasobu. Dystrybucja konfiguracji i historii poleceń ma odrębne wymagania. |
| Istniejące role i `@omnitron-dev/access` | Współdzielona hierarchia ról i dopasowywanie uprawnień | Delegowanie o zasięgu zasobu, aktywne budżety i nadania na poziomie kroków wymagają egzekwowania; same nazwy ról ich nie zapewniają |

Istotne granice źródłowe to `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
oraz `packages/titan-pm/src/process-workflow.ts`.

Podpisane, chronione dzierżawą i potwierdzane przez węzeł kontrakty `stack.stop` oraz
`stack.resume-installed` są zaimplementowane dla zarejestrowanych węzłów (rozłączenie
węzła równorzędnego lub wyczyszczenie lokalnego stanu nigdy nie liczy się jako
zatrzymanie zdalnych procesów). Starsze niepowiązane alokacje oraz dodatkowe mutacje
płaszczyzny sterowania (nowe wdrożenia, aprowizacja i stanowe przełączanie awaryjne)
nadal wymagają własnych bramek dopuszczenia. Wszystkie zaakceptowane edycje stanu
docelowego pozostają odizolowane od konfiguracji wykonywalnej, dopóki ścieżka wykonania
nie spełni tych granic.

## Model zasobów {#resource-model}

Należy używać jednego kanonicznego modelu środowiska. Istniejące stosy stają się jego
warstwą kompatybilności; nie utrzymuj niepowiązanego planisty środowisk obok
menedżera stosów.

| Zasób | Stabilna tożsamość i znaczenie |
| --- | --- |
| Projekt | Granica własności; nazwy wyświetlane mogą się zmieniać bez zmiany tożsamości |
| Środowisko | `dev`, `test`, `stage`, `prod` lub inna nazwa; polityka wydań, limity (quotas), powiązania i cele dostępności |
| Obciążenie | Logiczna aplikacja lub usługa, referencja artefaktu, adapter uruchomieniowy, zasoby, gotowość i kontrakt stanu |
| Replika / alokacja | Konkretna rewizja obciążenia umieszczona na wcieleniu węzła z rezerwacjami zasobów |
| Węzeł | Zarejestrowana tożsamość maszyny, bieżące wcielenie, zweryfikowane możliwości i zmierzona pojemność; jego adres jest wymienny |
| Pula węzłów | Kwalifikujące się zasoby, domeny awarii, polityka rezerw, granice zaufania i budżet pozyskiwania |
| Powiązanie usługi | Logiczna relacja konsument–dostawca rozwiązywana podczas wykonania do rzeczywistych punktów końcowych i referencji sekretów |
| Zasób danych | Tożsamość magazynu, własność replikacji i kopii zapasowych, dowody odzyskiwania, RPO i RTO |
| Trasa | Relacja ruchu lub publikacji, strategia aktualizacji i warunki gotowości |
| Operacja | Trwała próba realizacji przejrzanego planu, zawierająca kroki, potwierdzenia i stan odzyskiwania |

Identyfikator węzła, wcielenie węzła, identyfikator obciążenia, slot repliki i PID
procesu to odrębne pojęcia. Ponowne użycie adresu IP nie może dziedziczyć uprawnień
wykonania ani tożsamości piszącego po nieaktywnym serwerze. Węzeł zastępczy rejestruje
się jako nowe wcielenie i jest weryfikowany przed dopuszczeniem.

Stan pożądany, dopuszczony i zaobserwowany to oddzielne rewizje:

- **Pożądany** opisuje stan docelowy zaakceptowany przez autoryzowanego aktora.
- **Dopuszczony** identyfikuje dokładny plan, zestaw artefaktów, rewizję polityki oraz
  rezerwacje zasobów uprawnione do wywoływania efektów.
- **Zaobserwowany** zawiera dowody od właściciela lub środowiska uruchomieniowego, czas ich
  obserwacji oraz aktualność. Brak dowodów oznacza `unknown`, a nie zero, stan zdrowy lub zatrzymany.

Każdy zasób ma jawnie określoną własność pól. Intencja zarządzana przez Git nie może
zostać po cichu nadpisana przez Console ani agenta. Console może zaproponować do niej
zmianę lub operować na polach przypisanych do polityki czasu wykonania. Dopuszczenie
rozwiązuje konflikty zamiast polegać na tym, który kontroler zapisał jako ostatni.

## Od laptopa do produkcji {#from-a-laptop-to-production}

Środowisko deweloperskie korzysta z lokalnego kodu źródłowego i szybkiej pętli
zwrotnej. Środowiska test/stage/prod wykorzystują niezmienne wydania zgodnie z polityką
środowiska. Promocja na produkcję odwołuje się do tej samej zweryfikowanej tożsamości
artefaktu zamiast przebudowywać z bieżącego drzewa roboczego programisty. Należy
ponownie wykorzystać istniejące kontrakty [manifestu wydania i weryfikacji](./releases.md).

Zestaw artefaktów musi identyfikować rewizje źródeł, blokadę zależności, platformę i
architekturę, kompatybilność środowiska uruchomieniowego, artefakty aplikacji, zestaw
migracji oraz schemat konfiguracji. Sekrety pozostają wersjonowanymi referencjami.
Rotacja sekretu lub zmiana polityki może unieważnić oczekujący plan bez ujawniania
wartości w jego skrócie (digest) ani w UI.

Statyczne frontendy wymagają jawnego wyboru: konfiguracja w czasie wykonania z jednym
niezmiennym pakietem (bundle) albo oddzielnie budowane i atestowane warianty w ramach
jednego manifestu wydania. Pakiet testowy z wbudowanymi punktami końcowymi nie może
być uznany za identyczny co do bajtu z innym pakietem produkcyjnym. Budowania
wieloarchitekturowe podobnie przechowują odrębne sumy kontrolne w tym samym wydaniu.

Promocja przebiega przez bramki specyficzne dla środowiska: weryfikację artefaktów,
pojemność, kompatybilność danych, gotowość kandydata, testy dymne (smoke tests) oraz
sprawdzenia ruchu. Wynik z jednego węzła nie może atestować każdej repliki. Należy
utrwalić dokładne pomiary i warunki aktualności użyte do dopuszczenia kolejnego środowiska.

Migracje schematu należy uruchamiać raz w ramach istniejącego kontraktu koordynacji
Titan database/Kysera, a nie raz na każdą replikę. Należy preferować zmiany typu
expand/contract, które pozwalają na nakładanie się starej i nowej rewizji aplikacji.
Wycofanie wydania musi jawnie oceniać kompatybilność schematu i danych; zmiana
dowiązania symbolicznego aplikacji nie może cofnąć nieodwracalnej migracji.

## Rozmieszczanie i pojemność rezerwowa {#placement-and-reserve-capacity}

Oddziel ocenę dopuszczalności od rankingu. Słabo obciążona, ale niekompatybilna maszyna nie jest kandydatem. To rozróżnienie występuje również w [modelu harmonogramowania Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): praca logiczna i alokacje węzłów są rozdzielone, ograniczenia kandydatów poprzedzają punktację, a współbieżne plany wymagają sprawdzania konfliktów przy dopuszczaniu.

Weryfikacja dopuszczalności obejmuje:

- Uprawnienia środowiska/puli, tożsamość i inkarnację węzła, stan konserwacji/kwarantanny.
- System operacyjny, architekturę, wersję środowiska uruchomieniowego oraz wymagane możliwości wykonawcze, pamięci masowej i sieciowe.
- CPU, pamięć, dysk, I/O i inne zadeklarowane zasoby, z uwzględnieniem aktywnych rezerwacji.
- Osiągalność wymaganych usług, lokalność danych oraz ograniczenia podłączania pamięci masowej.
- Rozproszenie w domenach awarii, anty-kolokację (anti-affinity), wymaganą kolokację, porty oraz budżet dostępności.
- Wystarczająco świeże dowody pojemności i kondycji; brak pomiarów nie oznacza stanu bezczynności.

Szereguj wyłącznie dopuszczalnych kandydatów za pomocą wersjonowanej, deterministycznej polityki. Uwzględniaj efektywny zapas zasobów, presję zasobową, lokalność, rozproszenie w domenach awarii, oczekiwany koszt uruchomienia oraz koszt operacyjny. Udostępniaj w planie każdą składową punktacji i każde odrzucone ograniczenie. Stabilne rozstrzyganie remisów zapobiega nieuzasadnionemu przenoszeniu obciążeń między równoważnymi węzłami.

Rozliczanie zasobów musi odróżniać zarządzane rezerwacje od obciążenia niezarządzanego. Nie odejmuj podwójnie zarówno rezerwacji, jak i bieżącego zużycia dla tego samego obciążenia. Zarezerwuj zapas dla systemu operacyjnego i uwzględniaj tymczasowe nakładanie się instancji podczas wdrożenia. Odświeżaj zmierzone obciążenie niezarządzane i odrzucaj nieaktualne plany przed zatwierdzeniem rezerwacji w autorytatywnym magazynie.

Samo procentowe wykorzystanie CPU nie wystarcza: 90% przy różnej liczbie rdzeni nie oznacza tej samej pojemności, a usługi ograniczonej pamięcią nie można umieścić na węźle tylko dlatego, że CPU jest bezczynne. Odróżniaj twarde egzekwowanie limitów od rozliczania informacyjnego. Węzeł pozbawiony wymaganej funkcji izolacji lub egzekwowania zasobów nie może hostować obciążenia, którego polityka wymaga takiej gwarancji.

Węzły ciepłej rezerwy są zarejestrowane, uwierzytelnione, zdrowe, kompatybilne i ujęte w inwentarzu jeszcze przed incydentem. Maszyny zimne lub nieosiągalne nie stanowią pojemności gotowej do natychmiastowego użycia. Polityka puli odróżnia rezerwę awaryjną od zwykłej pojemności skalowania i odnotowuje momenty, w których odzyskiwanie korzysta z tej rezerwy.

Jeśli żaden preferowany węzeł nie spełnia kryteriów, ograniczona polityka awaryjna może zezwolić na tymczasowe rozmieszczenie na innym kwalifikującym się węźle, określając termin wygaśnięcia, pułap zasobów oraz zadanie naprawcze. Nadal musi ono spełniać ograniczenia bezpieczeństwa, danych i minimalnej dostępności. Nigdy nie eksmituj po cichu innej krytycznej usługi ani nie przekraczaj jej limitu tylko po to, aby plan wyglądał na udany.

## Odzyskiwanie bez konkurujących właścicieli {#recovery-without-competing-owners}

Utrata RPC oznacza utratę obserwacji. Podział sieci może pozostawić oryginalną aplikację nadal obsługującą użytkowników lub zapisującą do swojej bazy danych. Uruchomienie zastępczego pojedynczego zapisującego wyłącznie na podstawie takiego sygnału jest niebezpieczne. Kubernetes dokumentuje to samo zagrożenie tożsamości przy [wymuszonym usuwaniu nieosiągalnej instancji stanowej](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Sekwencja odzyskiwania jest jawna:

1. Wykryj naruszenie SLO lub nieaktualną obserwację; sklasyfikuj awarię procesu, awarię hosta, awarię zależności, awarię płaszczyzny sterowania lub nieznany stan łączności.
2. Zastosuj wygładzanie (debounce), wycofywanie czasowe (backoff) i współdzielony budżet awarii. Obejmij kwarantanną ulegającą awarii rewizję lub niesprawną zależność zamiast wielokrotnie przenosić każdą zależną aplikację.
3. Uzyskaj uprawnienia wymagane przez kontrakt stanu obciążenia. Tam, gdzie to konieczne, odetnij (fence) poprzedniego zapisującego; samo wygaśnięcie dzierżawy kontrolera nie dowodzi, że jego proces lub zapis zewnętrzny ustał.
4. Wskaż dopuszczalną alokację zastępczą i dokonaj jej niepodzielnej rezerwacji.
5. Zmaterializuj zweryfikowane artefakty i konfigurację. Odzyskuj lub podłączaj dane wyłącznie przez adapter będący ich właścicielem oraz na podstawie zadeklarowanych dowodów odzyskania.
6. Uruchom obciążenie i zweryfikuj gotowość, tożsamość, zależności oraz spójność danych.
7. Opublikuj trasy/punkty końcowe, wygaszaj stary ruch tam, gdzie jest osiągalny, i potwierdź zmianę.
8. Zapisz zaobserwowany wynik, zwolnij nieaktualne rezerwacje i zgłoś wszelkie zachowane zasoby lub nierozstrzygnięte efekty. Sprzątanie jest odrębną, dopuszczoną akcją.

Stary węzeł powracający po podziale sieci trafia do kwarantanny w celu uzgodnienia stanu. Nie może odzyskać swojej dawnej alokacji ani uprawnień zapisu tylko dlatego, że ma ten sam adres. Unikaj automatycznych oscylacji powrotu (failback); przeniesienie z rozmieszczenia awaryjnego do miejsca docelowego wymaga kolejnego planu i weryfikacji budżetu dostępności.

### Kontrakty stanu {#state-contracts}

| Klasa obciążenia | Wymagane dowody odzyskania |
| --- | --- |
| Bezstanowy handler żądań | Zweryfikowany artefakt, gotowa replika, przynależność do routingu oraz obsługa żądań odporna na duplikaty |
| Worker kolejkowy/okresowy | Własność dzierżawy/roszczenia, semantyka potwierdzeń oraz idempotentność lub deduplikacja efektów |
| Pojedynczy zapisujący | Dowód odcięcia (fencing) zaakceptowany przez organ autorytatywny danych/zasobu przed uruchomieniem kolejnego zapisującego |
| Replikowana baza danych | Potwierdzona przez adapter kadencja/lider, pozycja replikacji, polityka kworum oraz odcięcie starej instancji głównej |
| Usługa odtwarzana z kopii zapasowej | Zweryfikowana kopia zapasowa/suma kontrolna, ukończenie odtwarzania, pozycja odtwarzania dziennika oraz jawnie zaakceptowana granica utraty danych |
| Stan lokalny węzła bez źródła odzyskiwania | Rozmieszczenie zablokowane z podaniem dokładnej przyczyny braku danych |

RPO i RTO to zadeklarowane cele, a nie obietnice wywnioskowane ze stanu zdrowia kontenera. Mierz osiągalne odzyskiwanie względem tych celów. PostgreSQL, Redis, pamięć obiektowa i inne usługi stanowe zachowują własne protokoły odzyskiwania. Nie zastępuj tych protokołów ogólnym kopiowaniem woluminów ani nie myl replikacji monitoringu z replikacją danych aplikacji.

## Skalowanie na właściwym poziomie {#scaling-at-the-correct-level}

Titan PM kontroluje lokalną współbieżność puli. Omnitron kontroluje alokacje we flocie oraz łączną pojemność obciążenia. Każda zmienna decyzyjna ma jednego właściciela. Polityka floty określa budżet workerów na alokację, dzięki czemu niezależne kontrolery lokalne i globalne nie mogą wzajemnie mnożyć swoich decyzji skalowania.

Wykorzystuj zarówno sygnały obciążenia, jak i presję zasobową: percentyle opóźnień, wiek/głębokość kolejki, przepustowość, nasycenie pętli zdarzeń, koszt uruchomienia oraz budżet błędów. Polityki ograniczają minimalną i maksymalną liczbę replik, tempo zmian, okna stabilizacji, czas wyciszenia (cooldown) oraz całkowity koszt zasobów. Rosnąca kolejka spowodowana niedostępnością bazy danych nie może uruchamiać nieograniczonej liczby workerów.

Nieznane lub nieaktualne metryki blokują skalowanie w dół. Rozgrzewanie i gotowość decydują o tym, czy nowa replika kwalifikuje się do pomiarów. Wiele sygnałów wymaga jawnych reguł łączenia. Kubernetes HPA stanowi użyteczny [punkt odniesienia dla konserwatywnego podejścia przy brakujących metrykach i stabilizacji](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); Omnitron musi udostępniać własne dane wejściowe decyzji i limity, zamiast ślepo kopiować wzór procentowy.

Oddziel skalowanie obciążenia od pozyskiwania węzłów. Najpierw wykorzystuj odpowiednią zarejestrowaną pojemność, a następnie sięgaj po zatwierdzone rezerwy. Prowizjonowanie maszyn zależne od dostawcy jest opcjonalne i wymaga własnej polityki kosztów, poświadczeń oraz domen awarii. Obciążenia bare-metal, wirtualne i kontenerowe pozostają w pełni wyrażalne bez obowiązkowej integracji z chmurą.

## Trwałe operacje i dostępność płaszczyzny sterowania {#durable-operations-and-control-plane-availability}

Dziennik operacji rejestruje niezmienną intencję oraz każde przejście stanu. Minimalny rekord zawiera identyfikatory operacji i kroku, aktora/delegację, identyfikatory i inkarnacje celów, pożądaną generację, skróty artefaktów i argumentów, rewizję polityki, rezerwacje zasobów, epokę autorytetu, termin graniczny (deadline), numer próby, oczekiwane efekty oraz kontrakt odzyskiwania.

Zapisuj dopuszczenie, rezerwacje, stan operacji oraz wpis skrzynki nadawczej (outbox) w jednej niepodzielnej transakcji. Utraconą odpowiedź uzgadnia się po identyfikatorze operacji. Ponowienie dostarczenia na warstwie transportowej może powtórzyć żądanie; trwałe potwierdzenie węzła pozwala odróżnić je od nowego efektu. Nie obiecuj zewnętrznego wykonania dokładnie raz (exactly-once): adaptery muszą albo deduplikować stabilny identyfikator efektu, albo ustalić jego dotychczasowy wynik przed kolejną próbą.

Przydatne stany operacji to `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` oraz `needs-intervention`. Przekroczenie terminu granicznego może dać stan `unknown`. Anulowanie pozostaje żądaniem do momentu, aż wykonawca potwierdzi, co zostało zatrzymane. Kompensacja jest odrębną operacją z własnymi potwierdzeniami i błędami; nie wolno jej uruchamiać współbieżnie z nierozstrzygniętym efektem.

Wykorzystaj ponownie i wyodrębnij istniejące mechanizmy przepływów pracy Titan do opcjonalnego mechanizmu trwałego wykonania wraz z wdrażaniem ich kontraktów przechowywania i uzgadniania. Zachowaj kompatybilność istniejącej fasady PM działającej w tym samym procesie. Nie wprowadzaj kolejnego silnika DAG w systemie Omnitron, kolejnego harmonogramu w Console ani deklaracji trwałych przepływów pracy opartej w rzeczywistości na mapie w pamięci.

Magazyn autorytatywny obsługuje dwa jawne tryby:

| Tryb | Gwarancje i ograniczenia |
| --- | --- |
| Lokalny / pojedynczy kontroler | Transakcje SQLite i trwałe potwierdzenia po stronie jednego organu autorytatywnego; istniejące obciążenia przetrwają restart kontrolera, ale utrata maszyny z magazynem autorytatywnym wymaga odtworzenia z kopii |
| Kontroler HA | Jedna autorytatywna historia transakcyjna, dopuszczanie oparte na compare-and-swap, monotoniczne epoki odcinania (fencing) i certyfikowana semantyka przełączania awaryjnego; brak mutacji bez autorytetu |

Dostawca HA może korzystać z niezależnie zarządzanego wdrożenia PostgreSQL poprzez Titan database/Kysera, gdy jego konfiguracja replikacji i przełączania awaryjnego spełnia ten kontrakt. Opcjonalny, sprawdzony dostawca oparty na konsensusie jest kolejną implementacją, a nie nową obowiązkową zależnością. Nie buduj drugiego uproszczonego algorytmu konsensusu wokół obecnej klasy elekcji. Możliwości magazynu muszą być weryfikowane, a nie wywnioskowane z nazwy produktu. [Udokumentowane gwarancje etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) ilustrują, dlaczego odczyty autorytatywne, zatwierdzone zapisy i asynchroniczne obserwacje (watches) są odrębnymi gwarancjami.

Epoki wykonania są sprawdzane i utrwalane przez właściciela efektu. Ważny JWT lub przekonanie kontrolera o pełnieniu roli lidera nie wystarczają. Wycofanie stanu na węźle, odtworzenie magazynu autorytatywnego oraz ponowna rejestracja węzła wymagają jawnego uzgodnienia inkarnacji/epoki. Magazyn sterowania i jego ścieżka rozruchu (bootstrap) nie mogą zależeć wyłącznie od aplikacji, którą niedostępny kontroler musi najpierw uruchomić.

## Bezpieczeństwo i parytet agentów {#security-and-agent-parity}

Rozszerzaj istniejący system ról i uprawnień; nie dodawaj listy dozwolonych (allowlist) przeznaczonej wyłącznie dla agentów. Zakres zasobów obejmuje organizację/projekt, środowisko, obciążenie, pulę węzłów, zasób danych oraz operację. Uprawnienia rozróżniają odczyt, projektowanie, dopuszczanie, wykonywanie, anulowanie, promowanie, wygaszanie ruchu (draining), zmianę polityki oraz niszczenie zachowanych zasobów.

Efektywne uprawnienia agenta stanowią część wspólną bieżących praw jego właściciela, delegacji, zakresu konkretnego uruchomienia, terminu ważności, budżetów oraz polityki. Zatwierdzenie spełnia wymagany warunek akceptacji; nie nadaje jednak brakującego uprawnienia. Ponownie weryfikuj uprawnienia przy dopuszczaniu oraz przed każdym efektem uprzywilejowanym. Cofnięcie uprawnień blokuje przyszłe efekty i uruchamia zadeklarowaną politykę izolowania (containment) dla prac już trwających. Zobacz [operacje delegowane](./agents.md).

Węzeł rejestruje się z użyciem tożsamości maszynowej i zweryfikowanej relacji zaufania. Powiąż tożsamość transportową z identyfikatorem węzła nadawcy; uwierzytelniaj komunikaty elekcji i sterowania; ograniczaj krótkotrwałe poświadczenia wykonawcze do odbiorcy (audience), zasobów, operacji i epoki. Zastąp poleganie na anonimowych roszczeniach przynależności oraz szeroko używalnych sekretach podpisujących węzłów przed wdrożeniem automatyzacji HA.

Plany ujawniają efekty i identyfikatory zasobów bez wartości sekretów. Sekrety są rozwiązywane przez uprzywilejowanego brokera w trakcie wykonania i usuwane z logów, potwierdzeń oraz eksportów. Dowolna operacja SSH/skryptowa niesie uprawnienia systemowe swojego konta docelowego; nie może odziedziczyć wąskiego uprawnienia „napraw jedną usługę” wyłącznie przez opakowanie jej w wywołanie API.

Zapis intencji w audycie poprzedza efekty, a wynik następuje po weryfikacji. Przeszukiwalna kopia audytowa może być chwilowo niedostępna, jeśli trwały dziennik autorytatywny rejestruje operację; awaria dziennika autorytatywnego blokuje nowe efekty. Eksportuj audyt bezpieczeństwa do niezależnego odbiornika zgodnie z polityką retencji. Lokalna tabela typu append-only nie jest odporna na manipulacje ze strony administratora hosta.

## Interakcja z produktem {#product-interaction}

Przestrzeń robocza środowiska w Console powinna utrzymywać widoczność zakresu, docelowej generacji oraz bieżącego stanu zdrowia bez powielania dużych nagłówków. Udostępniaj widoki logicznego obciążenia, fizycznego rozmieszczenia, zależności danych oraz tras oparte na tym samym modelu zasobów. Style linii i dowody w inspektorze rozróżniają relacje zadeklarowane, zaobserwowane oraz nieznane.

Wybranie środowiska wyświetla jego zweryfikowane wydanie, dostępność, obciążenie pojemności i rezerwy oraz aktywne operacje. Edycja obciążenia otwiera kompaktowy inspektor replik, wymagań zasobowych, środowiska uruchomieniowego, powiązań i polityk. Przeciągnięcie rozmieszczenia tworzy wstępną propozycję; wykonać ją może wyłącznie zweryfikowany i dopuszczony plan.

Przegląd prezentuje wybrane i odrzucone węzły, delty zasobów, ruch objęty zmianą, wpływ na dostępność, wymagania odzyskiwania danych oraz limity kompensacji. Wykonanie pokazuje rzeczywisty postęp kroków, znaczniki czasu oraz potwierdzenia. Nieznana praca pozostaje widoczna wraz z następną bezpieczną akcją diagnostyczną. Operacje, których czasu trwania nie można oszacować, nie wyświetlają fałszywego wskaźnika procentowego.

Stosuj zarządzanie fokusem Prism/MUI, responsywne inspektory oraz polecenia klawiaturowe. Te same semantyczne identyfikatory operacji i ustrukturyzowane błędy obsługują format JSON w CLI oraz narzędzia agentowe. Zapisane widoki, skróty klawiaturowe i układ topologii są preferencjami użytkownika; nie mutują infrastruktury. Preferuj przyrostowe aktualizacje zdarzeń oraz łączone odczyty inwentarza zamiast oddzielnego odpytywania całej floty z każdego panelu.

## Rozproszony ruch przychodzący i publikacja usług {#distributed-ingress-and-service-publication}

Model obsługuje bramy, usługi źródłowe, workery ochronne oraz kontrolery publikacji jako zwykłe typowane obciążenia i relacje. Oddziel brzeg ruchu od brzegu sterowania i publikacji: wydawca Onionbalance nie jest serwerem proxy HTTP na ścieżce żądań. Jego [projekt](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) wyznacza granicę tego adaptera. Mechanizmy obrony punktów wprowadzania sieci Tor oraz wyzwanie HTTP proof-of-work to różne mechanizmy, o odmiennych metrykach i politykach.

Adaptery tras deklarują bezpieczną aktualizację i wycofanie zmian, propagację oraz testy gotowości. Pojemność rezerwowa i niezależne domeny awarii dotyczą również workerów ochronnych. Obciążenie ochronne nie może wyczerpać ostatnich zasobów płaszczyzny sterowania ani po cichu omijać izolacji usługi źródłowej. Każdy opcjonalny adapter raportuje możliwości, które faktycznie implementuje.

## Bramki dostarczania {#delivery-gates}

| Etap | Wymagany wynik przed włączeniem |
| --- | --- |
| Obserwacja i docelowa przestrzeń robocza | Dowody przypisane do węzła; nieznane stany; zamknięte schematy; ochrona przed współbieżną edycją; brak niejawnej mutacji środowiska uruchomieniowego |
| Trwałe wykonanie | Wspólne jądro przepływów pracy, utrwalone kroki, kolejka outbox i potwierdzenia, jawna niepewność, własność efektów uwierzytelniana przez węzeł, nazwy bezpieczne dla alokacji oraz zdalny cykl życia o określonym zakresie |
| Bezstanowe rozmieszczanie i naprawa | Rezerwacje, aktualna pojemność, domeny awarii, gotowość i routing, odgrodzone wykonanie, ograniczone użycie rezerwy oraz odzyskiwanie po restarcie |
| Stanowe odzyskiwanie | Adaptery dla poszczególnych usług; przetestowane kopie zapasowe i replikacja; dowody RPO/RTO; odgradzanie starego zapisującego; odmowa przy niewystarczających dowodach |
| Autorytet HA | Certyfikowana semantyka magazynu, testy rywalizacji wielu kontrolerów, trwałe epoki, obsługa podziałów sieci oraz niezależny bootstrap i przywracanie |
| Adaptacyjne skalowanie i pozyskiwanie zasobów | Ustabilizowana polityka wielosygnałowa, lokalna i globalna koordynacja budżetu, limity kosztów, bezpieczeństwo skalowania w dół oraz wyjaśnialne decyzje |

Domyślnie polegaj na obserwacji i zweryfikowanych planach. Ograniczone akcje automatyczne dla danego środowiska włączaj dopiero po przejściu bramki przez odpowiedni adapter i politykę. Nieobsługiwana operacja pozostaje jawną odmową wynikającą z braku możliwości, a nie niekompletnym „pomyślnym” wdrożeniem.

Macierz weryfikacji musi obejmować utracone żądania i odpowiedzi, zduplikowane dostarczanie, awarię przed zatwierdzeniem i po nim, wymianę węzła pod tym samym adresem, podziały sieci i nieaktualnych liderów, rozjazd zegarów, zapełnione dyski, wygasłe lub unieważnione uprawnienia, nieaktualne metryki, konflikty portów, współbieżne rezerwacje, uszkodzone artefakty, kończące się niepowodzeniem migracje, spóźnione handlery, nieudaną kompensację oraz powrót starego zapisującego. Przetestuj te same scenariusze przez CLI i Console oraz udowodnij, że niepowiązane aplikacje pozostają uruchomione podczas aktualizacji płaszczyzny sterowania.

Wstępna implementacja nadaje się do wydania wtedy, gdy deklarowany zestaw możliwości jest zweryfikowany, nieobsługiwane przypadki są jawnie określone, a procedury odzyskiwania odtwarzają zapisane dowody. Jakość przemysłową stanowi siła i przejrzystość tych gwarancji, a nie liczba udostępnionych jednocześnie przełączników czy adapterów.

## Audyt i projekt wdrożeń wieloprojektowych {#multi-project-deployment-audit-and-design}

Płaszczyzna sterowania używa rejestracji projektu do określania własności, stosu dla docelowego środowiska, skrótu manifestu dla artefaktu oraz tożsamości węzła i epoki właściciela do wykonania. Operatorzy i agenci korzystają z tych samych uwierzytelnionych metod Netron. Cel może hostować kilka projektów. Współdzielona infrastruktura wymaga jawnego właściciela oraz konsumentów.

| Granica | Zaimplementowane zachowanie | Konsekwencja operacyjna |
| --- | --- | --- |
| Źródło i budowanie | Zgłoszone budowanie przypina rewizje projektu i SDK. Kontroler planuje różne projekty w ograniczonych slotach. Każde zadanie jest właścicielem własnych logów, anulowania i katalogu budowania. | Inny zespół może zgłosić budowanie w trakcie trwania innego. Zduplikowane zgłoszenie dla tego samego projektu wskazuje jego istniejące zadanie. |
| Pojemność buildera | Zadania czekają w kolejności FIFO na kontrolerze o zajętych slotach. Rekord zadania przetrwa wymianę kontrolera. | CLI i Console udostępniają stany: w kolejce, uruchomione, zatrzymane, zakończone niepowodzeniem, przerwane oraz ukończone. Brak potwierdzenia ukończenia wymaga inspekcji. |
| Transport artefaktów | Budowanie na kontrolerze może opublikować sprawdzone artefakty w skonfigurowanym magazynie zgodnym z S3 i zapisać skrót indeksu. Pobranie weryfikuje pliki względem indeksu i dopuszcza manifest przed udostępnieniem wydania w katalogu docelowym. | Builder i kontroler wdrożeń muszą mieć dostęp do tego samego magazynu. Lokalny punkt końcowy MinIO na pętli zwrotnej na każdym hoście może wskazywać na różne buckety. |
| Dopuszczenie celu | Weryfikacja wydania i uruchomienie stosu współdzielą kontrole źródeł, bramek, środowiska uruchomieniowego oraz rozmieszczenia. Zamrożona aplikacja dostarcza własne SDK. | Środowisko testowe i produkcyjne mogą mieć inne rozmieszczenie. Zdiagnozuj brakujące bajty wydania, różniące się dane wejściowe źródeł oraz niezgodne środowisko uruchomieniowe przed wprowadzeniem zmian w procesach. |
| Własność mutacji | Kontroler uzyskuje odnawialne dzierżawy wdrożeniowe dla objętych węzłów. Niejednoznaczne polecenie zdalne zachowuje swoje odgrodzenie wykonania mimo utraty połączenia. | Osobne węzły dopuszczają niezależnych zapisujących. Natywne mutacje na współdzielonym hoście są obecnie serializowane. Niezmienne wdrożenie może poczekać na zidentyfikowanego posiadacza, zwalniając jednocześnie wszystkie pozostałe dzierżawy docelowe. Przekroczenie limitu czasu wymaga obserwacji poprzedniej operacji. |
| Dane i wycofywanie zmian | Sumy kontrolne migracji, historia wdrożeń, dowody uruchomienia środowiska wykonawczego oraz gotowość aplikacji są odrębnymi obserwacjami. | Zastosuj ponownie poprzedni zweryfikowany artefakt dopiero po sprawdzeniu zgodności danych. Migracja addytywna może przetrwać wycofanie zmian. Starszy proces bez atestacji jest oznaczany jako niezaraportowany. |
| Nadzór | Rezydujący właściciel utrzymuje procesy aplikacji przy życiu podczas zgodnego przekazania backendu. Wymiana właściciela ma własny cykl życia i weryfikację możliwości. | Zespół aplikacyjny może wdrażać na zgodny węzeł, podczas gdy inny zespół kwalifikuje aktualizację platformy. Wymiana współdzielonego właściciela wymaga własnego, zatwierdzonego okna serwisowego. |

### Izolacja na współdzielonym hoście {#isolation-on-a-shared-host}

Węzeł odbierający przechowuje deklarację infrastruktury, zaobserwowany stan oraz poświadczenia usług dla każdego projektu i stosu. Obecne kontrolery żądają wyłącznie poświadczeń bazy danych, pamięci podręcznej i magazynu zadeklarowanych dla danego wdrożenia. Żądanie poświadczeń bez określonego zakresu zostaje odrzucone na węźle hostującym kilka alokacji. Nazwy kontenerów, nakładające się opublikowane porty oraz współdzielone źródło montowania z użytkownikiem mającym prawo zapisu kolidują z inną zarejestrowaną alokacją. Współdzielone montowania tylko do odczytu pozostają użyteczne. Zweryfikowana instancja infrastruktury o pojedynczym zakresie odziedziczona przy przekazaniu może nadal obsługiwać swój pierwotny stos.

Slot budowania izoluje planowanie, anulowanie oraz katalog budowania. Zarejestrowany kod projektu nadal wykonuje się na koncie systemowym buildera. Dla wzajemnie niezaufanych projektów używaj osobnych builderów i zasobów testowych. Role operatorów kontrolera obejmują obecnie wszystkie zarejestrowane projekty. Prowizjonowanie węzłów oraz zapisywalna infrastruktura nadal korzystają z dzierżawy na poziomie hosta. Zachowane odzyskiwanie aplikacji w dołączonym klastrze ma osobne, podpisane operacje. Jego adapter wdrożeniowy wymaga odgrodzenia po stronie odbiorcy przed dopuszczeniem nowego zdalnego wydania.

### Wymagania dla niezależnych operacji na współdzielonym hoście {#requirements-for-independent-operations-on-a-shared-host}

Obecna wyłączna natywna dzierżawa zapisu chroni również operacje globalne dla hosta, takie jak prowizjonowanie usługi wykonawczej czy zmiana ruchu przychodzącego. Bezpieczne jej skrócenie wymaga, aby odbiorca udowodnił zbiór zapisu każdej mutacji. Sloty aplikacji oraz poświadczenia należą do projektu i stosu. Opublikowany port należy do powiązanego adresu i protokołu. Migracja bazy danych należy do fizycznej bazy danych i przestrzeni nazw migracji. Współdzielona usługa systemowa lub wolumen ma jednego zadeklarowanego właściciela. Wiele kontrolerów musi pozyskiwać te zasoby w deterministycznej kolejności i ponownie weryfikować własność u odbiorcy przed zastosowaniem mutacji.

Operacja wdrożeniowa powinna zachować uwierzytelniony podmiot inicjujący, projekt i stos, niezmienny manifest oraz poprzedni wybór, zaobserwowaną epokę właściciela, zbiór zasobów i potwierdzenia dla poszczególnych faz. Odzyskiwanie najpierw obserwuje każdy ukończony efekt. Worker może ponowić odczyt lub wysyłkę adresowaną treścią. Powtórzenie niepewnej migracji, zatrzymania procesu lub przełączenia ruchu wymaga uzgodnienia z usługą będącą właścicielem. Klienci mogą bezpiecznie ponownie łączyć się z tym samym identyfikatorem operacji.

Obecne budowanie uruchamia się na kontrolerze lub w jawnie skonfigurowanym natywnym builderze CI. Automatyczne kierowanie budowania do dołączonego workera Linux wymaga zadeklarowanego środowiska budowania, polityki zaufania, limitów zasobów oraz przenośnej rewizji źródeł. Maszyny deweloperskie mogą być jedynym źródłem prywatnego commita. Worker musi zweryfikować dostarczoną rewizję Git oraz plik blokady rejestru przed wykonaniem kodu projektu w swoim środowisku budowania. Robocze poświadczenia aplikacji muszą pozostać poza tym środowiskiem.

### Scenariusze akceptacyjne {#acceptance-scenarios}

* Zgłoś dwa projekty, anuluj trzecie zadanie w kolejce i zaobserwuj niezależny postęp oraz stany zakończenia w CLI i Console.
* Wymień kontroler po zapisaniu końcowego manifestu, a przed dostarczeniem wyniku zadania. Odzyskaj wynik z manifestu. Jeśli manifestu brakuje, uwidocznij przerwanie.
* Podejmij próbę drugiego zapisu do zajętego celu. Zaraportuj posiadacza i zakres bez wydawania kolejnej mutacji. Wdrożenie do rozłącznego celu może zostać kontynuowane.
* Przerwij łącze RPC po żądaniu zmieniającym stan, a przed otrzymaniem odpowiedzi. Zachowaj odgrodzenie, połącz się ponownie i sprawdź zapisany efekt przed kontynuacją.
* Przećwicz przejścia w przód i wstecz na rzeczywistym pliku wykonywalnym Node oraz ABI. Niezależnie zweryfikuj dopuszczony artefakt, gotowość aplikacji, rejestr migracji bazy danych oraz przywrócony ruch.
