---
sidebar_position: 2
id: "pl/omnitron/architecture"
slug: "/pl/docs/omnitron/architecture"
title: "Architektura"
description: "Ilustrowany przewodnik po węźle Omnitron, jego procesach owner i guardian, zarządzaniu prywatną flotą, przepływach danych oraz granicach aktualizacji."
locale: "pl"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Wewnątrz węzła. W całej flocie. {#inside-a-node-across-your-fleet}

**Węzeł** (node) to maszyna z uruchomioną instancją Omnitron. **Stos** (stack) to
wybrany zestaw aplikacji oraz infrastruktury dla danego projektu. Twoja stacja
robocza może zarządzać własnymi stosami oraz zdalnymi węzłami; dedykowany
serwer zarządzający potrafi robić to samo, bez konieczności utrzymywania
otwartego laptopa.

Warstwa sterowania (control plane) należy do Twojej instalacji. Między Tobą
a tymi maszynami nie jest wymagana żadna chmura obsługiwana przez Omnitron.
Zobacz dokument o [prywatności i własności](../foundations/privacy.md), aby
dowiedzieć się, dokąd trafiają dane operacyjne, oraz
[mapę pełnego stosu](../foundations/architecture.md), aby zobaczyć, jak Titan,
Netron, Prism i Lumen współpracują z nadzorcą.

## Jeden węzeł, trzy odrębne zadania {#component-map}

W **trybie rezydentnym** (resident mode) backend przyjmuje żądania zarządzające,
owner nadzoruje aplikacje, a guardian nadzoruje backend. Rozdzielenie tych ról
pozwala na kompatybilną aktualizację backendu z zachowaniem działających
procesów aplikacji.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Cylinder stanu grupuje kilka odrębnych magazynów; nie jest to jedna
współdzielona transakcja. Każdy komponent posiada własne trwałe rekordy.
Docker, PostgreSQL oraz dane aplikacji mają własne cykle życia.

| Komponent | Zadanie prostym językiem | Czego to nie oznacza |
| --- | --- | --- |
| **Backend** | Odbiera polecenia, weryfikuje uprawnienia, zarządza projektami, wydaniami i diagnostyką | Procesu, który musi być procesem nadrzędnym dla każdej aplikacji |
| **Owner** | Utrzymuje procesy aplikacji, workery, pule oraz obserwatory trybu deweloperskiego | Konta administratora ani właściciela projektu |
| **Guardian** | Utrzymuje nadzór nad wybraną generacją backendu i koordynuje jej podmianę | Drugiej maszyny ani klastra wysokiej dostępności |
| **Menedżer usług systemu operacyjnego** | Niezależnie nadzoruje procesy owner i guardian na hoście | Ochrony przed utratą hosta lub jego dysku |
| **Console** | Prezentuje obserwacje backendu i wysyła autoryzowane żądania | Niezależnego źródła prawdy o stanie aplikacji |

Domyślny **tryb sprzężony** (coupled mode) utrzymuje wykonanie w procesie
backendu. Nie oferuje on znanej z trybu rezydentnego podmiany backendu
z zachowaniem działających aplikacji. Włączenie trybu rezydentnego wymaga
początkowo restartu aplikacji. Zarządzany nadzór rezydentny obsługuje
obecnie systemy macOS i Linux. Przed wyborem ścieżki aktualizacji przeczytaj
[kontrakt przekazania](./backend-handoff.md).

## Poznaj granice awarii {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="pl" />

Powyższe scenariusze mają charakter poglądowy, nie są zaś połączeniem na żywo
z Twoimi maszynami. Utrata połączenia sterującego oznacza stan **nieznany**,
a nie zatrzymanie aplikacji. Podmiana procesu owner jest odrębną operacją
względem wymiany samego backendu i wymaga okna serwisowego aplikacji.

## Odczytywanie karty wykonania w Console {#console-execution-card}

Dla karty takiej jak `Owner PID 12871 · epoch 134 · active`:

| Pole | Znaczenie | Jak z tego korzystać |
| --- | --- | --- |
| **Owner PID** | Identyfikator procesu owner na danej maszynie | Służy do diagnostyki tego procesu; sam PID nie jest trwałym identyfikatorem |
| **Epoch** | Generacja lokalnego nadania uprawnień między procesem owner a kontrolerem | Pozwala odróżnić stare uprawnienia od aktualnie zaakceptowanego nadania; nie jest to wersja pakietu ani licznik restartów aplikacji |
| **Active** | Faza tego nadania kontroli wykonania | Nie stanowi dowodu na to, że każda aplikacja działa poprawnie |
| **Independent OS supervision** | Procesy owner i guardian mają osobny nadzór jako usługi hosta | Restart backendu nie musi zrywać drzewa procesów aplikacji |
| **Guardian PID** | Lokalny proces nadzorujący generacje backendu | Służy do diagnozowania nadzoru backendu oddzielnie od nadzoru aplikacji |
| **Last owner observation** | Czas ostatniego uzyskania obserwacji procesu owner przez backend | Pozwala ocenić aktualność danych; nieaktualna obserwacja nie dowodzi zatrzymania procesów |

Nazwy aplikacji i stosów są wybierane przez ich projekty. Nie stanowią one
dodatkowych ról na tym diagramie. Kondycja aplikacji, potwierdzenie wydania
oraz łączność z kontrolerem to odrębne obserwacje.

## Od stacji roboczej do prywatnej floty {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Są to opcje rozmieszczenia, a nie zalecenie tworzenia dwóch konkurujących
ze sobą kontrolerów. Wybierz jedną topologię kontrolera oraz politykę
uprawnień. Kontroler w strefie DMZ wymaga jawnego trasowania przez zaporę
w stronę przyłączonych węzłów; samo umieszczenie hosta w strefie DMZ nie
tworzy jeszcze granicy bezpieczeństwa.

**Flota** (Fleet) zapewnia inwentarz oraz operacje zdalne. **Koordynacja
klastra** (Cluster coordination) opcjonalnie dostarcza dzierżawę uprawnień
opartą na PostgreSQL. Żaden z tych mechanizmów nie przenosi automatycznie bazy
danych, nie migruje działających procesów na inny host ani nie czyni wszystkich
operacji bezpiecznymi w warunkach podziału sieci. Każda operacja wymaga
weryfikacji uprawnień po stronie odbiorcy oraz zaobserwowanego rezultatu.
Zaimplementowane kontrakty opisuje [przewodnik po klastrach](./cluster.md).

Zamknięcie przeglądarki ani utrata połączenia ze stacją roboczą nie zatrzymuje
samoczynnie aplikacji działających rezydentnie na zdalnym węźle. Zarządzanie
na żywo oraz podgląd obserwacji wymagają przywrócenia połączenia. Aplikacje
nadal podlegają także własnym zależnościom danych i sieci.

## Śledzenie żądania uruchomienia {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

Orkiestrator rozwiązuje graf wybranych aplikacji i uruchamia ich procesy. Tryb
deweloperski może budować kod źródłowy i obserwować zmiany; wybrane wydanie
uruchamia swój zachowany artefakt. Pomyślny rozruch procesu (fork), udana sonda
kondycji oraz potwierdzone wydanie to różne stwierdzenia. Korzystaj
z wynikowych obserwacji zamiast traktować samo wysłanie polecenia jako sukces.

## Połączenia z węzłem {#the-three-planes}

Netron dostarcza kontrakty RPC. Warstwy transportowe i tożsamość wywołującego
decydują o tym, jak klient do nich dociera; aplikacyjna usługa RPC oraz API
zarządzające mają odrębne granice uprawnień.

### Lokalne gniazdo administracyjne {#1-management-plane--unixomnitrondaemonsock}

Lokalna ścieżka zarządzania to zazwyczaj `~/.omnitron/daemon.sock`. Jej
uprawnienia w systemie plików ograniczają dostęp do konta danej instancji.
Dostęp przez lokalne gniazdo jest uprzywilejowany; nie udostępniaj go
niezaufanemu procesowi tylko dlatego, że działa lokalnie.

### Zdalne RPC {#2-public-tcp-plane--tcp00009700}

Skonfigurowany punkt nasłuchu TCP obsługuje uwierzytelnionych klientów
zdalnych. Gdy pominięto `host`, `effectiveBindHost()` przyjmuje domyślnie
`127.0.0.1` dla roli `master` (rola domyślna) oraz `0.0.0.0` dla `slave`;
użyteczne wdrożenie zdalne wymaga świadomie dobranego adresu nasłuchu oraz
polityki sieciowej. Uwierzytelnianie RPC nie zastępuje szyfrowania transportu:
skonfiguruj bezpieczną sieć lub transport odpowiedni dla danego wdrożenia.

### RPC w przeglądarce {#3-http--ws-plane--http00009800}

W standardowej konfiguracji hostowanej Console serwer nginx serwuje pakiet
webowy oraz przekazuje żądania Netron HTTP i WebSocket do backendu. Przy
`httpPort: 9800` publiczny interfejs Console nasłuchuje na `9800`, a porty
mostka backendu to `9801` i `9802`. Skorzystaj z
[przewodnika konfiguracji](./configuration.md), aby dobrać host i porty;
powyższe numery nie nakazują publicznego wystawiania usług w internecie.

### Uwierzytelnianie i role {#auth-model--three-roles}

Role demona `viewer`, `operator` oraz `admin` kontrolują dostęp do metod
zarządzających. Punkty końcowe uwierzytelniania mają własną politykę. Te same
mechanizmy weryfikacji po stronie backendu obowiązują niezależnie od tego, czy
żądanie pochodzi z CLI, Console czy adaptera agenta. Zobacz dokument
o [uwierzytelnianiu i RBAC](./auth-rbac.md).

## Uruchamianie, zastępowanie i odzyskiwanie {#daemon-lifecycle}

Rezydentne uruchomienie ustanawia procesy owner, guardian oraz wybrany backend,
uzgadnia trwałą intencję projektów i obserwuje aplikacje. Kompatybilne
przekazanie backendu sprawdza kandydata, zapisuje punkt kontrolny, przekazuje
sterowanie i weryfikuje odtworzenie stanu, podczas gdy owner pozostaje aktywny.

**Aktualizacja procesu owner** (owner update) zatrzymuje i odtwarza hosta
wykonawczego aplikacji. Jej plan musi wymieniać stosy do ponownego
uruchomienia, stosy pozostawione jako zatrzymane, zachowywaną infrastrukturę
oraz poprzednie artefakty niezbędne do odzyskania. Wycofanie backendu nie
potrafi cofnąć migracji bazy danych aplikacji. Całkowita awaria hosta wymaga
odtworzenia samego hosta i jego trwałych danych, a nie jedynie ponownego
połączenia Console.

### Tożsamość procesu {#pid-manager}

Pliki PID oraz prywatne rekordy środowiska uruchomieniowego identyfikują
procesy lokalne. Operacje wiążą się także z tożsamością procesu owner,
generacją uprawnień oraz dowodami ze środowiska uruchomieniowego. Ponownie
użyty PID nie może być traktowany jako dowód na to, że poprzedni proces
przetrwał.

### Trwały stan {#state-store--statejson}

Stan sterowania jest oparty na SQLite. Baza backendu `data/daemon-state.db`
przechowuje rejestry oraz intencję; wykonanie rezydentne posiada własną bazę
`execution/state.db`. Selektor środowiska uruchomieniowego ma osobną bazę
`runtime/state.db`. Dostarczanie logów korzysta z osobnych dzienników. Dawne
ustawienie `state.json` jest ścieżką importu starszego stanu, a nie obecnym
autorytatywnym modelem przechowywania.

Utrwalona intencja określa, co powinno działać. Obserwacje procesów mówią, co
faktycznie zaobserwowano. Zapisana obserwacja nie dowodzi, że proces żyje
w tym momencie. Nie usuwaj stanu sterowania w celu rozwiązania problemu
o nieznanym wyniku.

### Zadania cykliczne {#daemon-scheduler}

Zaplanowana diagnostyka, kopie zapasowe oraz uzgadnianie wiążą się z własnym
kosztem wykonania i zasobów. Kwalifikacja aktualizacji sprawdza trwające
operacje przed wycofaniem ich kontrolera. Długotrwałe zadania wymagają
ograniczonego czasu wykonania oraz zarejestrowanego wyniku; sam okresowy
licznik czasu nie stanowi trwałego harmonogramowania.

## Infrastruktura zachowuje osobny cykl życia {#infrastructure-subsystem}

Backend rozwiązuje zadeklarowane zasoby i wywołuje odpowiedniego dostawcę
infrastruktury. Docker zarządza kontenerami i wolumenami; baza danych zarządza
własnymi trwałymi rekordami. Owner aplikacji zarządza wykonywaniem aplikacji.

Zweryfikowany restart aplikacji może zachować istniejące kontenery i dane.
Zmiana deklaracji infrastruktury może wymagać osobnej aktualizacji kontenerów.
W planie sprawdź natywną tożsamość zasobów, zachowanie wolumenów oraz
odzyskiwanie z kopii zapasowych, zamiast zakładać, że każdy restart daje taki
sam efekt. Zobacz dokumenty o [infrastrukturze](./infrastructure.md) oraz
[gotowości do wydania](./release-readiness.md).

## Usługi operatorskie i Console {#built-in-rpc-services}

Usługi projektów, wydań, kopii zapasowych, plików, terminala oraz
monitorowania udostępniają operacje backendu o określonym zakresie. Pełną
listę ich kontraktów metod zawiera
[dokumentacja usług](./services-reference.md); dostępność zależy od roli
i konfiguracji demona.

### Hostowanie Console {#webapp-host}

Console to klient oparty na Prism/React. Jego warstwa frontendowa może być
podmieniana niezależnie od wydania aplikacji, jednak kontrakt między frontendem
a backendem musi pozostać zgodny. Tabele oraz karty kondycji prezentują
obserwacje backendu wraz z informacją o tym, czy te obserwacje są aktualne.

## Śledzenie danych operacyjnych {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Odbiorcy strumienia dostarczania potwierdzają własny postęp. Rekordy muszą
pozostać na dysku, dopóki wymagani odbiorcy nie potwierdzą odbioru. Odłączony
kolektor może zatem pozostawić zaległości i zużywać przestrzeń dyskową. Są to
dane operacyjne podlegające Twojej polityce przechowywania, a nie obowiązkowy
kanał telemetrii dostawcy.

### Metryki {#data-flow--metrics-aggregation}

Obserwacje procesów trafiają do lokalnej historii oraz bufora wychodzącego
replikacji (replication outbox). Kontroler pobiera oczekujące rekordy i zapisuje
wynikową historię. Wykres powinien odróżniać brakujące próbki od zdrowego zera.
Zbieranie, retencję oraz diagnostykę pamięci masowej opisuje
[przewodnik po obserwowalności](./observability.md).

### Uprawnienia klastra {#data-flow--leader-election-cluster-mode}

Po włączeniu PostgreSQL serializuje pozyskiwanie i odnawianie dzierżawy
kontrolera. Jej epoka (epoch) należy do uprawnień klastra i jest odrębna od
lokalnej epoki procesu owner pokazywanej w Console. Obsługiwani odbiorcy
weryfikują uprawnienia przed wykonaniem chronionych efektów. Nie jest to
niezależne kworum konsensusu ani ogólna gwarancja automatycznego przełączenia
awaryjnego. Zobacz sekcję o
[uprawnieniach i blokowaniu efektów](./cluster.md#authority-and-effect-fencing).

### Pamięć warstwy sterowania i pamięć aplikacji {#database-and-diagnostics-boundaries}

Baza danych warstwy sterowania przechowuje operacje oraz obserwacje. Baza
danych aplikacji przechowuje rekordy tej aplikacji. Podczas diagnozowania bazy
danych wybierz konkretny projekt i stos; zielony status bazy danych kontrolera
nie oznacza, że baza projektu jest osiągalna, zdrowa ani objęta kopią zapasową.

## Połączenie wszystkich elementów {#putting-it-together}

Zacznij od [konfiguracji](./configuration.md) oraz
[modelu projektów i stosów](./projects.md), a następnie wybierz
[przepływ wydań](./releases.md). Przy aktualizacjach kontrolera korzystaj
z procedury [zastępowania backendu](./backend-handoff.md), a gdy musi zmienić
się host wykonawczy — z opisanej tam odrębnej procedury przejścia procesu
owner. Dokument o
[projekcie odpornej warstwy sterowania](./resilient-control-plane.md) wyraźnie
oznacza propozycje oraz braki możliwości; nie jest to lista gwarancji
zapewnianych domyślnie przez każdą instalację.
