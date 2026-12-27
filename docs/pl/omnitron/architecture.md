---
sidebar_position: 2
id: "pl/omnitron/architecture"
slug: "/pl/docs/omnitron/architecture"
title: "Architektura"
description: "Ilustrowany przewodnik po węźle Omnitron, jego procesach owner i guardian, zarządzaniu prywatną flotą, przepływach danych oraz granicach aktualizacji."
locale: "pl"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# Wewnątrz węzła. W całej flocie. {#inside-a-node-across-your-fleet}

**Węzeł** to maszyna, na której działa instancja Omnitron. **Stos** to wybrany
zestaw aplikacji i infrastruktury dla projektu. Twoja stacja robocza może
zarządzać własnymi stosami oraz zdalnymi węzłami; dedykowany serwer zarządzający
może robić to samo, bez polegania na otwartym laptopie.

Płaszczyzna sterowania należy do Twojej instalacji. Między Tobą a tymi maszynami
nie jest wymagana żadna chmura obsługiwana przez Omnitron. Zobacz
[prywatność i własność danych](../foundations/privacy.md), aby dowiedzieć się,
dokąd trafiają dane operacyjne, oraz [mapę pełnego stosu](../foundations/architecture.md),
aby zobaczyć, jak Titan, Netron, Prism i Lumen współpracują wokół nadzorcy.

## Jeden węzeł, trzy odrębne zadania {#component-map}

W **trybie rezydentnym** backend przyjmuje żądania zarządzania, owner
nadzoruje aplikacje, a guardian nadzoruje backend. Rozdzielenie tych zadań
pozwala zachować działające procesy aplikacji podczas kompatybilnej aktualizacji
backendu.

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

Walec stanu grupuje kilka magazynów danych; nie jest to jedna wspólna
transakcja. Każdy komponent posiada własne trwałe rekordy. Docker, PostgreSQL
oraz dane aplikacji mają własne cykle życia.

| Komponent | Zadanie w prostych słowach | Czego to nie oznacza |
| --- | --- | --- |
| **Backend** | Odbiera polecenia, sprawdza uprawnienia, zarządza projektami, wydaniami i diagnostyką | Proces, który musi być rodzicem każdej aplikacji |
| **Owner** | Utrzymuje procesy aplikacji, workery, pule i obserwatory deweloperskie | Konto administratora ani właściciel projektu |
| **Guardian** | Nadzoruje wybraną generację backendu i koordynuje jej wymianę | Druga maszyna ani klaster wysokiej dostępności |
| **Menedżer usług systemu operacyjnego** | Niezależnie nadzoruje procesy owner i guardian na hoście | Ochrona przed utratą hosta lub jego dysku |
| **Console** | Wyświetla obserwacje backendu i wysyła autoryzowane żądania | Niezależne źródło stanu aplikacji |

Domyślny **tryb sprzężony** utrzymuje wykonywanie aplikacji w procesie backendu.
Nie zapewnia on wymiany backendu z zachowaniem działających aplikacji, znanej z
trybu rezydentnego. Włączenie trybu rezydentnego wymaga początkowo restartu
aplikacji. Zarządzany nadzór rezydentny obejmuje obecnie systemy macOS i Linux.
Przeczytaj [kontrakt przekazania](./backend-handoff.md) przed wyborem ścieżki
aktualizacji.

## Poznaj granice awarii {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="pl" />

Są to scenariusze poglądowe, a nie aktywne połączenie z Twoimi maszynami.
Utracone połączenie sterujące oznacza stan **nieznany**, a nie zatrzymany.
Wymiana procesu owner jest odrębną operacją od wymiany samego backendu i wymaga
okna serwisowego aplikacji.

## Jak czytać kartę wykonania w Console {#console-execution-card}

Dla karty takiej jak `Owner PID 12871 · epoch 134 · active`:

| Pole | Znaczenie | Jak go używać |
| --- | --- | --- |
| **Owner PID** | Identyfikator procesu owner na tej maszynie | Diagnozuj ten proces; sam PID nie jest trwałą tożsamością |
| **Epoch** | Generacja lokalnego nadania uprawnień między procesem owner a kontrolerem | Odróżniaj stare uprawnienia od aktualnie zaakceptowanego nadania; nie jest to wersja pakietu ani licznik restartów aplikacji |
| **Active** | Faza tego nadania kontroli nad wykonywaniem | Nie dowodzi, że każda aplikacja jest zdrowa |
| **Niezależny nadzór OS** | Procesy owner i guardian mają osobny nadzór usług hosta | Restart backendu nie musi zrywać drzewa procesów aplikacji |
| **Guardian PID** | Lokalny proces nadzorujący generacje backendu | Diagnozuj nadzór backendu niezależnie od nadzoru aplikacji |
| **Ostatnia obserwacja procesu owner** | Kiedy backend ostatnio uzyskał obserwację z procesu owner | Oceniaj świeżość danych; nieaktualna obserwacja nie jest dowodem zatrzymania procesów |

Nazwy aplikacji i stosów są wybierane przez ich projekty. Nie stanowią one
dodatkowych ról na tym diagramie. Zdrowie aplikacji, potwierdzenie wydania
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

Są to opcje rozmieszczenia, a nie zalecenie tworzenia dwóch konkurujących ze
sobą kontrolerów. Wybierz topologię kontrolera oraz politykę uprawnień.
Kontroler w strefie DMZ wymaga jawnych tras zapory sieciowej do przyłączonych
węzłów; samo umieszczenie hosta w DMZ nie tworzy granicy bezpieczeństwa.

**Flota** zapewnia inwentarz i operacje zdalne. **Koordynacja klastra**
opcjonalnie dostarcza dzierżawę uprawnień opartą na PostgreSQL. Żadne z tych
rozwiązań nie przenosi automatycznie bazy danych, nie migruje działających
procesów na inny host ani nie czyni wszystkich operacji bezpiecznymi w razie
podziału sieci. Każda operacja wymaga weryfikacji uprawnień po stronie odbiorcy
oraz zaobserwowanego rezultatu. [Przewodnik po klastrze](./cluster.md) opisuje
zaimplementowane kontrakty.

Zamknięcie przeglądarki lub utrata połączenia ze stacją roboczą sama w sobie
nie zatrzymuje aplikacji rezydentnych na zdalnym węźle. Zarządzanie na żywo
i obserwacje wymagają przywrócenia połączenia. Aplikacje nadal podlegają także
własnym zależnościom od danych i sieci.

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

Orkiestrator rozwiązuje wybrany graf aplikacji i uruchamia jej procesy. Tryb
deweloperski potrafi budować źródła i obserwować zmiany; wybrane wydanie
uruchamia swój zachowany artefakt. Udany fork, pozytywna sonda zdrowia oraz
potwierdzone wydanie to różne stwierdzenia. Opieraj się na wynikowych
obserwacjach, zamiast traktować wysłane polecenie jako sukces.

## Połączenia z węzłem {#the-three-planes}

Kontrakty RPC dostarcza Netron. Transporty i tożsamość wywołującego decydują
o tym, jak klient do nich dociera; usługa RPC aplikacji i API zarządzania
mają odrębne granice uprawnień.

### Lokalny socket zarządzania {#1-management-plane--unixomnitrondaemonsock}

Lokalna ścieżka zarządzania to zazwyczaj `~/.omnitron/daemon.sock`. Jej
uprawnienia w systemie plików ograniczają dostęp do konta instancji. Dostęp
do lokalnego socketu jest uprzywilejowany; nie udostępniaj go niezaufanemu
procesowi wyłącznie dlatego, że działa lokalnie.

### Zdalne RPC {#2-public-tcp-plane--tcp00009700}

Skonfigurowany nasłuch TCP obsługuje uwierzytelnionych klientów zdalnych.
Domyślne ustawienie hosta to `127.0.0.1`; użyteczne wdrożenie zdalne wymaga
świadomego skonfigurowania nasłuchu i polityki sieciowej. Uwierzytelnianie
RPC nie jest szyfrowaniem transportu: skonfiguruj bezpieczną sieć lub transport
odpowiedni dla danego wdrożenia.

### RPC przeglądarkowe {#3-http--ws-plane--http00009800}

W standardowej konfiguracji hostowanego Console serwer nginx serwuje pakiet
webowy i przekazuje żądania HTTP oraz WebSocket dla Netron do backendu. Przy
`httpPort: 9800` publiczny Console działa na porcie `9800`, a porty mostka
backendu to `9801` i `9802`. Skorzystaj z
[przewodnika konfiguracji](./configuration.md) dla wybranego hosta i portów;
podane numery nie oznaczają ekspozycji w publicznym internecie.

### Uwierzytelnianie i role {#auth-model--three-roles}

Role demona `viewer`, `operator` oraz `admin` kontrolują metody zarządzania.
Punkty końcowe uwierzytelniania mają własną politykę. Te same sprawdzenia
backendu mają zastosowanie niezależnie od tego, czy żądanie pochodzi z CLI,
Console, czy adaptera agenta. Zobacz
[uwierzytelnianie i RBAC](./auth-rbac.md).

## Uruchamianie, wymiana i odzyskiwanie {#daemon-lifecycle}

Rozruch rezydentny ustanawia procesy owner, guardian oraz wybrany backend,
uzgadnia trwałą intencję projektu i obserwuje aplikacje. Kompatybilne
przekazanie backendu weryfikuje kandydata, zapisuje punkt kontrolny, przekazuje
kontrolę i weryfikuje odzyskanie, podczas gdy owner pozostaje aktywny.

**Aktualizacja procesu owner** zatrzymuje i odtwarza hosta wykonawczego
aplikacji. Jej plan musi wskazywać stosy do zrestartowania, stosy do
pozostawienia zatrzymanymi, infrastrukturę do zachowania oraz poprzednie
artefakty potrzebne do odzyskiwania. Wycofanie backendu nie cofnie migracji
bazy danych aplikacji. Pełna awaria hosta wymaga odtworzenia hosta i jego
trwałych danych, a nie tylko ponownego połączenia Console.

### Tożsamość procesu {#pid-manager}

Pliki PID oraz prywatne rekordy środowiska uruchomieniowego identyfikują lokalne
procesy. Operacje wiążą się również z tożsamością procesu owner, generacją
uprawnień oraz dowodami ze środowiska uruchomieniowego. Ponownie użyty PID nie
może być traktowany jako dowód, że poprzedni proces przetrwał.

### Trwały stan {#state-store--statejson}

Stan sterowania jest oparty na SQLite. Baza backendu `data/daemon-state.db`
przechowuje rejestry i intencję; wykonanie rezydentne ma własną bazę
`execution/state.db`. Selektor środowiska uruchomieniowego ma osobną bazę
`runtime/state.db`. Dostarczanie logów korzysta z osobnych dzienników. Stare
ustawienie `state.json` jest ścieżką importu dla starszego stanu, a nie
obecnym autorytatywnym modelem przechowywania.

Zapisana intencja mówi, co powinno działać. Obserwacje procesów mówią, co
rzeczywiście widziano. Zapisana obserwacja nie dowodzi, że proces żyje teraz.
Nie kasuj stanu sterowania, aby rozstrzygnąć nieznany wynik.

### Praca zaplanowana {#daemon-scheduler}

Zaplanowana diagnostyka, kopie zapasowe i uzgadnianie mają własne koszty
wykonania i zasobów. Kontrola dopuszczenia aktualizacji sprawdza oczekujące
operacje przed wycofaniem ich kontrolera. Długotrwałe zadania wymagają
ograniczonego czasu wykonania i zarejestrowanego wyniku; sam okresowy timer
nie stanowi trwałego harmonogramowania.

## Infrastruktura zachowuje osobny cykl życia {#infrastructure-subsystem}

Backend rozwiązuje zadeklarowane zasoby i wywołuje ich dostawcę
infrastruktury. Docker zarządza kontenerami i wolumenami; baza danych zarządza
własnymi trwałymi rekordami. Owner aplikacji zarządza wykonywaniem aplikacji.

Przejrzany restart aplikacji może zachować istniejące kontenery i dane. Zmiana
deklaracji infrastruktury może wymagać osobnej aktualizacji kontenera.
Sprawdź w planie natywną tożsamość zasobu, retencję wolumenów oraz odtwarzanie
z kopii zapasowych, zamiast zakładać, że każdy restart daje ten sam efekt.
Zobacz [infrastrukturę](./infrastructure.md) oraz
[gotowość wydania](./release-readiness.md).

## Usługi operatorskie i Console {#built-in-rpc-services}

Usługi projektów, wydań, kopii zapasowych, plików, terminala oraz
monitorowania udostępniają operacje backendu o określonym zakresie.
[Dokumentacja referencyjna usług](./services-reference.md) zawiera listę ich
kontraktów metod; dostępność zależy od roli i konfiguracji demona.

### Hostowanie Console {#webapp-host}

Console jest klientem Prism/React. Jego frontend można wymienić niezależnie
od wydania aplikacji, ale kontrakt frontend/backend musi pozostać
kompatybilny. Jego tabele i karty zdrowia pokazują obserwacje backendu, w tym
informację o tym, czy te obserwacje są świeże.

## Śledzenie danych operacyjnych {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Odbiorcy dostarczania potwierdzają własny postęp. Rekordy muszą pozostać na
miejscu, dopóki wymagani odbiorcy nie potwierdzą dostarczenia. Odłączony
kolektor może więc pozostawić zaległości i zająć miejsce na dysku. Są to dane
operacyjne podlegające Twojej polityce przechowywania, a nie wymagany kanał
analityczny dostawcy.

### Metryki {#data-flow--metrics-aggregation}

Obserwacje procesów trafiają do lokalnej historii oraz skrzynki wychodzącej
replikacji. Kontroler pobiera oczekujące rekordy i utrwala wynikową historię.
Wykres powinien odróżniać brakujące próbki od zdrowego zera.
[Przewodnik obserwowalności](./observability.md) omawia zbieranie, retencję
oraz diagnostykę magazynu.

### Uprawnienia klastra {#data-flow--leader-election-cluster-mode}

Po włączeniu PostgreSQL serializuje pozyskiwanie i odnawianie dzierżawy
kontrolera. Jej epoka należy do uprawnień klastra i jest odrębna od lokalnej
epoki procesu owner wyświetlanej w Console. Obsługiwani odbiorcy weryfikują
uprawnienia przed wykonaniem chronionych efektów. Nie jest to niezależne
kworum konsensusu ani ogólna gwarancja automatycznego przełączenia awaryjnego.
Zobacz [uprawnienia i separację efektów](./cluster.md#authority-and-effect-fencing).

### Magazyn sterowania i magazyn aplikacji {#database-and-diagnostics-boundaries}

Baza danych płaszczyzny sterowania przechowuje operacje i obserwacje. Baza
danych aplikacji przechowuje rekordy tej aplikacji. Wybierz projekt i stos
podczas diagnozowania bazy danych; zielony status bazy danych kontrolera nie
dowodzi, że baza danych projektu jest osiągalna, zdrowa lub objęta kopią
zapasową.

## Złożenie elementów w całość {#putting-it-together}

Zacznij od [konfiguracji](./configuration.md) oraz
[modelu projektu i stosu](./projects.md), a następnie wybierz
[przepływ pracy wydań](./releases.md). Użyj
[wymiany backendu](./backend-handoff.md) do aktualizacji kontrolera oraz jego
osobnej procedury przejścia procesu owner, gdy musi zmienić się host
wykonawczy. [Projekt odpornej płaszczyzny sterowania](./resilient-control-plane.md)
wyraźnie oznacza propozycje i luki w możliwościach; nie jest to lista
gwarancji zapewnianych już przez każdą instalację.
