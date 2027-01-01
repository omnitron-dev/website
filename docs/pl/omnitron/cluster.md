---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster + flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu, operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Klaster + flota {#cluster-fleet}

Gdy Omnitron działa na więcej niż jednym węźle, ich pracę
koordynują dwa podsystemy: **klaster** (wybór lidera, spójność
płaszczyzny sterowania) oraz **flota** (inwentarz węzłów, zapytania międzywęzłowe).

Na tej stronie opisano oba podsystemy. Operatorzy pojedynczych węzłów mogą ją pominąć — żaden z
tych mechanizmów nie działa bez ustawienia `cluster.enabled: true` ani bez
zarejestrowanych węzłów floty.

Zweryfikowano względem `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Wizualne wprowadzenie do pojęć właściciela, guardiana, topologii węzłów oraz terminologii
Console znajdziesz w [przewodniku po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ----- | ------- | ---------- |
| Klaster | Lider / węzeł podrzędny w małym zestawie demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe na flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Wsadowa replikacja między demonami | `OmnitronSync` |

Demon w roli `role: master` pełni funkcję płaszczyzny sterowania. Demon w roli
`role: slave` działa autonomicznie i synchronizuje się z powrotem do węzła master przez
`OmnitronSync`. Opcjonalna koordynacja klastra obserwuje bieżącego posiadacza dzierżawy bazodanowej przez
`OmnitronCluster`; nie przenosi ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Rozwiązanie |
| ----- | --- |
| Pojedyncza maszyna, brak potrzeby HA | Żadne z powyższych — domyślna rola `role: master`, bez klastra |
| Wiele maszyn, bez koncepcji lidera (każdy demon niezależny) | Flota — rejestracja węzłów, zapytania między nimi |
| Wiele kontrolerów wymagających wspólnej obserwacji uprawnień | Opcjonalna koordynacja dzierżawą PostgreSQL; efekty zewnętrzne nadal wymagają odgradzania (fencing) po stronie odbiorcy |
| Środowisko wieloregionowe z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym masterem | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z autorytatywnym PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` zapisuje tożsamość kontrolera, świeżą inkarnację dla
każdego cyklu życia procesu, trwałą dziesiętną epokę oraz czas wygaśnięcia mierzony przez PostgreSQL.
Migracja `016_cluster_lease` tworzy tę tabelę za pośrednictwem fasady migracji Omnitron.
Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to dawną implementację wyborów równorzędnych (peer election). `requestVote` i
`leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie może ogłosić się
liderem, zmienić kadencji (term) ani zablokować wyborów. Wszystkie pozostałe metody RPC klastra
wymagają uwierzytelnionego uprawnienia.

Pozyskanie i odnowienie dzierżawy są zatwierdzane synchronicznie. Kandydaci serializują się poprzez ten
sam wiersz w bazie danych; zwolnienie dzierżawy zachowuje epokę zamiast ją usuwać.
Nowy właściciel otrzymuje wyższą epokę. Wygasłego przydziału nie można odnowić, a stary
właściciel nie może zwolnić dzierżawy swojego następcy. Łańcuchy dziesiętne zachowują epoki powyżej
bezpiecznego zakresu liczb całkowitych w języku JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy kandydaci muszą korzystać z tej samej bazy danych z prawem zapisu. Jej polityka odtwarzania/przełączania awaryjnego
musi zachowywać zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie
niezależne kworum Raft ani replikowany dziennik poleceń Omnitron.

### Uprawnienia i odgradzanie efektów {#authority-and-effect-fencing}

Worker dopuszcza zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu podpisu Ed25519
kontrolera oraz odczytaniu bieżącej dzierżawy z głównej instancji PostgreSQL z prawem zapisu.
Podpisany plan wiąże zarejestrowany klaster i węzeł, źródłowy projekt i stos, rewizję
właściciela, generacje aplikacji, niezmienne identyfikatory kontenerów oraz czas wygaśnięcia. Worker
zapamiętuje najwyższą zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza uprawnienia
pomiędzy wyłączeniem aplikacji, wycofaniem infrastruktury a usunięciem kontenerów.
Utrata dzierżawy może pozostawić częściowe zatrzymanie. Przed kontynuacją sprawdź wynik dla każdego węzła i pobierz świeży
plan od bieżącego lidera. Praca dopuszczona przed przekazaniem władzy może
zostać dokończona. Nieosiągalny węzeł pozostaje niepotwierdzony.

Użyj `PostgresLeaseStore.withLease` dla efektów w ramach tej samej transakcji PostgreSQL.
Protokół odbiorcy obsługuje operacje `stack.stop` oraz `stack.resume-installed`.
Odzyskiwanie wiąże ostatnie zatrzymanie węzła, generacje aplikacji, zachowane wydanie, konfigurację
uruchamiania i rozmieszczenie z nową podpisaną operacją. Każdy węzeł sprawdza aktywną
dzierżawę przed otwarciem swojego właściciela oraz przed wysłaniem każdego uruchomienia. Uruchomienie już
dopuszczone może zostać dokończone mimo przekazania przywództwa. Kolejne uruchomienia wymagają aktualnych
uprawnień. Plan odzyskiwania ma pięciominutowe okno akceptacji. Nowe wdrożenia i aprowizacja infrastruktury wymagają osobnych adapterów
odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications). Stanowe przełączenie awaryjne dodatkowo
wymaga bariery (fence) egzekwowanej przez usługę danych. Zobacz [bramki wydania](./release-readiness.md).

Kontroler ogranicza lokalną świeżość od momentu **przed** wysłaniem zapytania do bazy danych, używając
czasu monotonicznego oraz strażnika wygaśnięcia opartego na czasie zegarowym na wypadek uśpienia hosta. Opóźniona odpowiedź
nie może rozpocząć nowego pełnego czasu życia. Awaria bazy danych, utrata odnowienia lub wygasłe
potwierdzenie przełączają kontroler w tryb followera. Oczekujące żądania nie mogą go przywrócić
po zamknięciu ani po ustąpieniu zleconym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` na współdzielonej bazie danych uprawnień.
Skonfiguruj środowisko usługi demona za pomocą zmiennej `OMNITRON_CLUSTER_DATABASE_URL`.
Nadaj kontrolerom uprawnienia `SELECT`, `INSERT` i `UPDATE` do tabeli `titan_database_leases`.
Workery wymagają wyłącznie `SELECT`. Zdalne połączenia wymagają `sslmode=verify-full`.
Stosuj politykę przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy dzierżawy.

Ustaw poniższe pola w prywatnym pliku `$OMNITRON_HOME/config.json` instancji.
Użyj tego samego identyfikatora klastra u wszystkich uczestników oraz unikalnego, stabilnego identyfikatora odbiorcy na
instalację. Przypnij pasujący `nodeId` każdego celu w jego topologii stosu. Adres węzła
może zmieniać się niezależnie od tożsamości, która zaakceptowała alokację.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Oba pola czasowe są opcjonalne. Każda dzierżawa musi obejmować co najmniej trzy interwały
heartbeat. Kontrolery potrzebują również lokalnej tożsamości floty na potrzeby wyborów. Trwała
rejestracja workera odrzuca brakującą konfigurację lub inną tożsamość przy restarcie.
Zwykłe floty z pojedynczym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Uwierzytelnienie | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna uprawnień, epoka, obserwowany lider oraz świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie bieżącej epoki i odczekanie jednego interwału dzierżawy przed ponownym udziałem w rywalizacji |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler ma obecnie potwierdzony świeży przydział |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w `fencedOperations`.
W automatyzacji użyj `omnitron --json cluster status`. Pole `participant` rozróżnia
kontroler, zarejestrowanego workera oraz samodzielnego demona. Workery zgłaszają swoją zarejestrowaną
tożsamość. Starszy równorzędny węzeł bez usługi diagnostycznej zwraca nieznane uczestnictwo
oraz niezerowy kod wyjścia CLI. Kontrola wstępna odzyskiwania osobno sprawdza możliwości właściciela procesu
oraz zachowane dowody.
`term` jest dziesiętnym łańcuchem epoki lub ma wartość `null`, gdy nie zaobserwowano uprawnień.
Wygasła obserwacja nie ma pola `leaderId`. Dawne pole `votedFor` zostało usunięte.
CLI zgłasza te same uprawnienia i przyczyny, które są zwracane do diagnostyki węzła w Console.

Jeśli zwolnienia dzierżawy nie można potwierdzić, operacja ustąpienia (step-down) zgłasza niepowodzenie; lokalny
kontroler pozostaje zdegradowany, a dzierżawa bazodanowa wygasa w normalnym trybie. Nigdy nie
twierdzi ona, że inny kontroler już przejął rolę. Zamknięcie procesu również
unieważnia oczekujące wyniki pozyskania/odnowienia przed zwolnieniem uprawnień.

### Granica aktualizacji {#upgrade-boundary}

Przed wymianą backendu przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt
wycofania (rollback). Istniejące procesy master/slave nie wymagają włączonej
koordynacji klastra. Nie mieszaj kontrolerów starszych wyborów równorzędnych i kontrolerów
dzierżawy w aktywnej płaszczyźnie sterowania: wyłącz starsze wybory u wszystkich
uczestników przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana
ani nie przenosi działających obciążeń, ani nie dowodzi bezpieczeństwa stanowego przełączenia awaryjnego.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy narzędzie do śledzenia skrótów konfiguracji, gdy uruchomienie klastra na kontrolerze zakończy się powodzeniem.
Narzędzie to udostępnia funkcje pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja
plików ekosystemu między kontrolerami nie jest wpięta w uruchamianie demona. Przejrzane
deklaracje wdrażaj na każdym kontrolerze niezależnie.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Odrębna od klastrów. Flota to dowolny zbiór zarejestrowanych węzłów;
nie wymagają one wyboru lidera.

| Metoda | Uwierzytelnienie | Efekt |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według id |
| `getSummary()` | viewer | Zbiorczy stan zdrowia, liczności |
| `registerNode(registration)` | operator | Dodanie węzła do floty |
| `removeNode({nodeId})` | operator | Usunięcie |
| `setRole({nodeId, role})` | operator | Awans / degradacja |
| `drainNode({nodeId})` | operator | Nałożenie wstrzymania rozmieszczania na punkt końcowy (`{ success, drainRevision }`); działające procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | operator | Zdjęcie wstrzymania rozmieszczania, gdy heartbeat węzła jest świeży (`<= 30s`) i `drainRevision` się zgadza |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Zdjęcie wstrzymania rozmieszczania na węźle offline i oznaczenie go jako offline |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` raportuje również `drainingNodes` obok liczb węzłów online i offline. Opróżnianie (draining) nakłada wstrzymanie akceptacji na ten konkretny punkt końcowy (`host` bez rozróżniania wielkości liter + `port`), dzięki czemu nowe rozmieszczenia go pomijają, podczas gdy uruchomione obciążenia pozostają online aż do jawnej migracji lub zatrzymania.

### Żywotność floty {#fleet-liveness}

Harmonogram master aktualizuje swój własny zarejestrowany wiersz w skonfigurowanym interwale kontroli kondycji. Zdalna kondycja i łączność pochodzą ze sprawdzeń wobec zarejestrowanych węzłów oraz uwierzytelnionych obserwacji sieci mesh. Wywołujący nie może zaktualizować żywotności dowolnego węzła, podając jego identyfikator.

Próg wykrywania stanu offline we flocie jest sterowany przez
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty utrzymuje rejestr działających węzłów; `OmnitronNodes` przechowuje
**zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH,
historię kondycji). Ich zakresy częściowo się pokrywają, ale służą innym celom.

Główne kategorie metod:

- **Inwentarz**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Łączność**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Konfiguracja sprawdzeń**: `getCheckConfig`, `setCheckConfig`
  (limity czasu ping/SSH/omnitron).

### Paski dostępności {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca
historyczną kondycję pogrupowaną w przedziały czasowe. Aplikacja webowa wykorzystuje
to do wyświetlania zielono-żółto-czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje czas dostępności ping / omnitron jako ułamek z zakresu `0.0–1.0`.
(Worker monitora kondycji demona utrzymuje dłuższe
okno retencji — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ale te parametry sterują przechowywaniem wyników sprawdzeń, a nie domyślnym
oknowaniem tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły podrzędne (slave) lokalnie zbierają metryki, logi, ślady (traces) oraz zdarzenia alertów. Węzeł główny (master) pobiera paczki danych przez uwierzytelnione połączenie Netron co 15 sekund, przetwarza je (ingest), a następnie potwierdza przyjęte, zduplikowane lub jawnie odrzucone identyfikatory. Nieudane wpisy pozostają w kolejce oczekujących.

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?})` | Po stronie węzła podrzędnego: pobierz oczekujące dane bez czekania na okresową synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwolnij identyfikatory i zapisz ich wynik: zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzony rozmiar kolejki w bajtach i jej wiek, trwała historia potwierdzeń, ciągły postęp oraz odnotowane straty |

Dla zachowanej historii użyj metod `readUnverifiedMetrics` i `acknowledgeReconciliation` w ramach [uzgadniania po stronie kontrolera](#reconcile-historical-metric-receipts). Metody przeznaczone wyłącznie do komunikacji maszynowej, `issueAlertDrill` oraz `inspectAlertDrill`, realizują stronę workera w [teście dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

Dla zgłoszonych do rejestru węzłów kontroler zawsze otwiera tunel Xec SSH do demona i przekazuje swój token typu bearer wyłącznie do numerycznego gniazda nasłuchującego na pętli zwrotnej (loopback). Sam osiągalny publiczny port TCP pozwala jedynie na sprawdzenie aktywności (liveness probe). Wbudowany mechanizm nawiązywania połączeń siatki (mesh dialer) wystawia dla każdego węzła pięciominutowe poświadczenie z rolą `service_role`. Odnawia je na tym samym peerze Netron na 30 sekund przed wygaśnięciem, łącząc współbieżne wywołania i odczyty heartbeat. Tunel SSH oraz bieżące operacje pozostają nienaruszone. Węzeł niezależnie weryfikuje podpisaną tożsamość i czas jej ważności przy każdym wywołaniu.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie blokuje wysłanie oczekującej operacji i wymusza ponowne połączenie ze świeżym poświadczeniem; nie powoduje natomiast powtórzenia mutacji aplikacyjnej. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, podczas gdy przekroczenie czasu na warstwie transportowej nie zakłada błędnego sekretu. Status siatki udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError`, bez ujawniania samych danych poświadczenia. CLI i Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Przy wprowadzaniu wygasania tokenów dla pojedynczych wywołań zaktualizuj węzeł główny przed węzłami podrzędnymi: starsze instancje master nie potrafią odnowić tożsamości dopuszczonego peera. Niestandardowy dialer może dostarczać `refreshCredential` i `expiresAt`; nieodnawialne poświadczenia wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może badać żywotność (liveness), ale nie może realizować replikacji.

Uwierzytelnianie siatki wymaga od zdalnego demona potwierdzenia podmiotu `service_role` ze skończonym czasem ważności. Sam ping dowodzi jedynie osiągalności. Odczyt wersji wydania na potrzeby dopuszczenia do sieci, odpytywanie kolejki wychodzącej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego peera. Wiele identyfikatorów węzłów wskazujących na ten sam adres demona sprawia, że adres ten jest niedostępny do sterowania, dopóki wpis w rejestrze nie stanie się jednoznaczny.

Wdrożenia stosów korzystają z tego samego przypisanego w rejestrze adresu demona, portu oraz opcjonalnego identyfikatora węzła co siatka. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie jeszcze przed uruchomieniem połączenia SSH.

Podczas inicjalizacji SSH porównaj zaobserwowany odcisk klucza maszyny z niezależnie zweryfikowaną kopią przed jego zatwierdzeniem. Automatyzacja używa przypisanego pinu dla dokładnej nazwy maszyny, portu SSH i użytkownika. Bez pinu Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` na koncie kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim będzie mogła otrzymać poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Zaprojektowane z myślą o replikacji **docelowo spójnej (eventually consistent)**:
- Węzły podrzędne buforują włączone kategorie danych w lokalnym SQLite WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może wymusić usunięcie najstarszych niedostarczonych wpisów; takie straty są odnotowywane.
- Pobieranie przez węzeł główny wznawia się po ponownym uwierzytelnionym połączeniu; nieudane wpisy pozostają w buforze.
- Ponawianie połączenia wykorzystuje wykładnicze wydłużanie czasu oczekiwania (exponential backoff); procesy aplikacji działają niezależnie.
- Paczki idempotentne — bezpieczne do ponownego przesłania.
- Rozwiązywanie konfliktów: dla konfiguracji wygrywa znacznik czasu węzła głównego; dane z węzłów podrzędnych są zapisywane wyłącznie przez dopisywanie (append-only).

### Przepływ synchronizacji {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Jeśli węzeł główny jest offline, aplikacje na węzłach podrzędnych działają dalej niezależnie. Replikacja przechowuje dane aż do osiągnięcia skonfigurowanego limitu bufora. Po powrocie węzła głównego oczekujące dane są pobierane w kolejnych cyklach; status zachowuje również dowody ewentualnych strat.

### Osobny odczyt stanu połączenia, kolejki i dostarczania {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` oraz widok szczegółów węzła w Console stosują tę samą interpretację poprzez bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/sync-reading`:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Połączony kanał RPC dowodzi jedynie osiągalności, a nie działania replikacji. Zanim węzeł główny zaraportuje postęp, wymagany jest aktualny status. Pusta kolejka oznacza stan opróżniony (drained); niedawne potwierdzenie przy świeżej kolejce oznacza dotrzymywanie kroku (keeping up). Starsze oczekujące dane oznaczają nadrabianie zaległości (catching up), a kolejka bez niedawnego potwierdzenia jest opóźniona (behind). Czasy trwania mierzone są na węźle źródłowym, dzięki czemu rozbieżność zegarów między maszynami nie generuje pozornych opóźnień.

Nowe węzły raportują dokładny rozmiar ładunków UTF-8 w bajtach. `bufferSize` obejmuje oczekujące ładunki; `retainedBufferSize` uwzględnia także zwolnione wpisy oczekujące na retencję. Żadna z tych wartości nie odpowiada rozmiarowi plików SQLite, jego indeksów ani dziennika WAL w systemie plików. Rekord typu singleton utrzymywany przez wyzwalacze transakcyjne wraz z wyszukiwaniem po indeksach dostarcza status bez konieczności skanowania całej kolejki przy każdym odpytaniu. Starsze schematy korzystają z rezerwowego pomiaru.

Opcjonalny obiekt `evidence` przetrwa wymianę demona oraz standardową retencję:

| Pole | Znaczenie |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; nie zakłada się żadnych gwarancji dla wcześniejszych danych |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągły numer sekwencyjny, który nie jest już oczekujący; może obejmować odrzucenia lub usunięcia z powodu limitów |
| `committedThrough` | Ciągłe, trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone przez początkowy zapis w bazie danych lub późniejsze uzgodnienie powiązane z ładunkiem |
| `discardedRows` | Trwale odrzucone wpisy zwolnione po odnotowaniu informacji o odrzuceniu |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu dostarczenia ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Zapisane znaczniki czasu dla potwierdzonych zapisów oraz znanych strat |
| `reconciliation` | Późniejsze wartości `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje tę zapisaną epokę począwszy od `firstTrackedId`. Starsze buforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiornik pochodzi sprzed wprowadzenia rozliczania potwierdzeń. Brak tej wartości nie oznacza ani trwałego zapisu, ani utraty; znajdują się one poza tą granicą uzgadniania i nie są po cichu uznawane za zweryfikowane.

Te pola sekwencyjne są ciągami znaków, co pozwala zachować pełną precyzję liczb całkowitych. Granica przed pierwszym śledzonym wpisem oznacza, że nie potwierdzono jeszcze żadnego ciągłego odbioru. Liczniki odnoszą się do wskazanej epoki śledzenia. Straty pozostają widoczne nawet po opróżnieniu kolejki; restart ani przebieg retencji nie mogą ich wymazać.

Węzeł główny utrwala wynik każdego potwierdzenia w tej samej transakcji co same dane. Utracona odpowiedź i powtórzona paczka zachowują ten wynik: wcześniejsze odrzucenie nigdy nie staje się zatwierdzonym duplikatem. Jeśli zapisanie odrzucenia się nie powiedzie, źródło zachowuje dany wpis jako oczekujący. Począwszy od migracji `015_persistent_metrics`, metryki są zapisywane za pośrednictwem adaptera PostgreSQL z biblioteki Titan w tej samej transakcji. Udane potwierdzenia dowodzą więc zatwierdzenia zarówno ładunku, jak i jego wpisu w rejestrze (ledger). Oryginalny znacznik czasu pomiaru oraz uwierzytelniony węzeł źródłowy zostają zachowane.

Na zaktualizowanych demonach podrzędnych adapter SQLite z biblioteki Titan zapisuje historię wykresów oraz kolejkę wychodzącą replikacji (outbox) w jednej transakcji. Nieudany zapis do kolejki wychodzącej wycofuje obie operacje; ponowne próby z tymi samymi identyfikatorami próbek nie dodają duplikatów do kolejki. Zastępuje to mechanizm znacznika odpytywania (watermark), który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa niedostarczonych wpisów z kolejki wychodzącej.

Historyczne wpisy `unverifiedRows` nie są automatycznie promowane podczas aktualizacji. Starszy cel przechowujący dane wyłącznie w pamięci mógł odebrać wartości bez trwałego zapisania ich oryginalnych próbek. Starsze węzły mogą od razu otrzymywać nowe trwałe potwierdzenia, ale wymagają własnej aktualizacji backendu, aby uzyskać atomową lokalną kolejkę wychodzącą. Limity bufora i liczniki znanych strat nadal obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj `omnitron --json node reconcile <node>`, aby sprawdzić zachowane, zwolnione wpisy metryk. Dodaj flagę `--restore`, jeśli zamierzasz naprawić zidentyfikowaną historię. Strony są ograniczone liczbą wpisów i rozmiarem w bajtach, utrwalają epokę oraz granicę źródła i zwracają kursor oparty na zestawie kluczy (keyset cursor). Zwykłe zbieranie danych i replikacja działają dalej niezależnie.

Próbka pasuje tylko wtedy, gdy zgadzają się jej nazwa metryki, aplikacja, węzeł źródłowy, etykiety, oryginalny znacznik czasu oraz wartość. Próbkowane ponownie (resampled) wykresy nie są dokładnymi próbkami źródłowymi. Ponowne użycie identyfikatora z inną zawartością powoduje błąd transakcji. Brakująca historia jest odtwarzana z wykorzystaniem tej samej stabilnej tożsamości próbki i adaptera Titan PostgreSQL co podczas zwykłego przetwarzania (ingestion). Odtworzenie starego punktu nie nadpisuje najnowszej wartości wskaźnika (gauge).

Dziennik `sync_reconciliations` na węźle głównym zapisuje nowy dowód `present` lub `restored`, skrót (hash) ładunku, tożsamość próbki, epokę źródłową, pierwotny wynik w rejestrze, identyfikator potwierdzenia oraz czas weryfikacji. Odtworzone próbki, dowody oraz liczniki podsumowujące są zatwierdzane wspólnie. Pierwotne stwierdzenie `sync_ingested` zostaje zachowane: dzisiejsza naprawa nie dowodzi, że starszy odbiornik trwale zapisał dane w momencie pierwotnego dostarczenia.

Po stronie źródła dowód musi być zgodny z wciąż zachowanym, niezmiennym ładunkiem oraz epoką. Jego dziennik, zmniejszenie `unverifiedRows` oraz zwiększenie `committedRows` są zatwierdzane w jednej transakcji SQLite WAL/FULL. Potwierdzenie rezerwuje blokadę zapisu w SQLite jeszcze przed odczytem migawki źródła, dzięki czemu współbieżne bieżące przetwarzanie nie może unieważnić odroczonego podniesienia transakcji z odczytu do zapisu. Pierwotne wartości `syncOutcome` oraz `syncedAt` pozostają bez zmian. Powtórzone strony i utracone odpowiedzi nie mogą policzyć ani odtworzyć tego samego wpisu dwukrotnie. Po błędzie ponów próbę z tym samym kursorem; nie jest potrzebny reset kolejki ani przywracanie bazy danych. Inne kategorie, oczyszczone ładunki, odrzucone wpisy, kolidująca zawartość oraz inna epoka nie mogą zostać potwierdzone za pomocą tej ścieżki odzyskiwania metryk.

Opcjonalny dziennik posiada własną historię migracji `sync_reconciliation_migrations` z sumami kontrolnymi, wykorzystującą publiczny mechanizm uruchamiania migracji Omnitron poprzez Titan/Kysera. Dodaje on dwie tabele i pozostawia główny rejestr bez zmian. Zweryfikowany worker zbudowany z tego samego kodu może uzgodnić starszy węzeł równolegle z jego działającym demonem, bez zmiany właściciela aplikacji ani jednostek serwisowych. Przypnij i zweryfikuj wersję workera, użyj istniejących natywnych zależności węzła i najpierw przetestuj ponowne otwarcie jego bazy danych w starszym środowisku uruchomieniowym. Standardowe CLI używa RPC i nigdy nie instaluje workera niejawnie.

Odtwarzanie respektuje ustawienie `monitoring.metrics.historyMaxAge`; wcześniej zatwierdzone dane, które zniknęły w wyniku retencji, nie są po cichu przywracane. Dowód odnotowuje wcześniejszy trwały zapis, a nie bezterminowe przechowywanie ładunku ani dostępność repliki czy kopii zapasowej. Dzienniki dowodów przechowują skróty i tożsamości niezależnie od retencji wykresów i kolejki, bez pełnych ładunków. Dopóki istnieje jakakolwiek nierozwiązana luka historyczna lub odnotowana strata, ciągła granica zachowuje się zachowawczo i może pozostać na swoim poprzednim poziomie. Przesuwa się poza ten obszar niepewności dopiero wtedy, gdy wszystkie luki zostaną rozstrzygnięte i nie pozostanie żadna znana strata. CLI oraz Console odróżniają liczby zweryfikowanych/odtworzonych wpisów od nierozwiązanej historii; nieczytelny dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia przed potwierdzeniami dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają pierwotnego, trwałego dowodu dostarczenia. Zwykłe polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny audyt zachowanej historii pozwala ustalić, co istnieje obecnie, bez przepisywania pierwotnych oświadczeń ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj następującą kolejność:

1. Zabezpiecz spójne migawki SQLite na ich węzłach źródłowych, zanim retencja kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki oraz kopie zapasowe PostgreSQL; wyklucz bazy walidacyjne i syntetyczne rekordy testów dymnych.
2. Zweryfikuj pokrywające się tożsamości źródeł względem ich pełnej zawartości. Połącz powtarzające się migawki według oryginalnej sekwencji bufora lub UUID logu. Zapisz hasze plików źródłowych, dokładne granice czasowe, liczby wierszy oraz wszelkie brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem miejsca docelowego. Metryka musi zgadzać się co do oryginalnej nazwy, wartości, znacznika czasu i znormalizowanych etykiet. Przesamplowany miernik (gauge) nie jest oryginalnym pomiarem. Stare logi SQLite przechowywały milisekundy zamiast przesyłanej sekwencji mikrosekundowej: porównuj je z zachowaną precyzją, uwzględniając wszystkie pola strukturalne oraz liczbę identycznych rekordów.
4. Odtwarzaj wyłącznie brakujące kwalifikujące się rekordy. `reconcileHistoryPage` korzysta z adaptera transakcji PostgreSQL w Titan; ładunki, dowody stron i liczniki postępu są zatwierdzane wspólnie z trwałymi ustawieniami PostgreSQL. Utrzymuj uwierzytelniony transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron jawnie określone w zweryfikowanym workerze utrzymaniowym. Demon nigdy nie instaluje ani nie uruchamia go niejawnie.
5. Powtórz porównanie zawartości w trybie tylko do odczytu po zakończeniu odzyskiwania. Zachowaj migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy lub ograniczenia precyzji.

Surowe pliki mogą dostarczać dodatkowe zdarzenia nieobecne w migawkach baz danych. Zachowaj oryginalne pliki na macierzystym węźle, w tym ustalony zakres bajtów dla aktywnych plików. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu oraz jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość strukturalną, jak i czas oraz komunikat istniejącego zdarzenia: niezgodność metadanych stanowi jawny przypadek nierozwiązany, a nie zgodę na dodanie duplikatu czy nadpisanie starego wiersza. Wiersze bez daty oraz niekompletne rekordy wielowierszowe pozostaw w archiwum; liczba fizycznych linii nie odpowiada liczbie utraconych zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie na podstawie dodatkowych dowodów tożsamości. Na przykład dwa sąsiednie rekordy cyklu życia mogą wskazywać różne wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne linie, ich hasze i wszystkie zapisane pola, zanim uznasz je za dwa osobne zdarzenia. Sama różnica w wartości metadanych nie rozstrzyga, czy zdarzenia brakuje, czy to samo zdarzenie zostało przekształcone.

Zapisz zweryfikowane odzyskiwanie jako nowy obiekt `HistoryManifest` z polem `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`), `evidenceDigest` oraz zwięzłym `explanation`. Odwołanie musi pasować do już zweryfikowanego źródła na tym samym węźle i w tej samej kategorii, ze znaną dodatnią liczbą braków równą oczekiwanej liczbie rekordów nowego źródła. Oryginalny manifest i dowody stron pozostają niezmienione. Nieznane liczby, zmienione odciski palców, konkurencyjne odzyskiwania ani wygasłe rekordy nie mogą zamknąć luki. Dopiero końcowa transakcja zawierająca każdy oczekiwany wiersz i poprawny łańcuch haszy ujawnia osobny dowód odzyskiwania. Są to zweryfikowane operacje utrzymaniowe, a nie nowe RPC akceptujące dowolne flagi rozstrzygania.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp; `sync_history_pages` przechowuje uporządkowane hasze stron oraz wyniki zatwierdzeń. Ich osobna historia migracji z sumami kontrolnymi korzysta z mechanizmu uruchomieniowego Omnitron/Titan/Kysera. Strony tworzą łańcuch haszy, którego końcowy skrót i łączna liczba wierszy muszą zgadzać się z manifestem źródła. Utracona odpowiedź pozwala odtworzyć tę samą stronę; zmienione dane, przerwany łańcuch lub sprzeczna tożsamość powodują niepowodzenie transakcji. Częściowy import pozostaje jawnie częściowy. Zwykłe pozyskiwanie danych, bieżące mierniki, liczniki źródeł i własność aplikacji pozostają nienaruszone.

Sprawdź pokrycie poleceniem `omnitron node check <node>` lub rozwiń sekcję **Historia przed potwierdzeniami · pokrycie i luki** w diagnostyce węzła w Console. Oba mechanizmy odczytują to samo DTO `history`: granice czasowe źródła, liczbę sprawdzonych i oczekiwanych wierszy, liczbę wierszy obecnych i odtworzonych, czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka wyświetla swoje wyjaśnienie, czas weryfikacji i osobny identyfikator źródła w polu `resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta kolejka nie zamienia jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk odrzuca punkty wykraczające poza swój horyzont historii. Brakujące logi spoza wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych archiwach źródłowych; nie są ponownie wstawiane tylko po to, aby znów zostać usunięte. Dowody zatwierdzeń opisują audyt w określonym momencie, a nie trwałe przechowywanie każdego ładunku. Kopie zapasowe bazy danych mogą niezależnie dowodzić istnienia UUID logów i ich pełnej zawartości bez tworzenia drugiej kopii w aktywnej tabeli.

### Powtarzalne natywne pakiety węzła {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator odrzuca każdą zmianę tego pliku blokady przed opublikowaniem katalogu kandydata. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, jednak wersje ich zależności przechodnich nie są zamrożone. Dołącz i zwaliduj plik blokady podczas przygotowywania powtarzalnego wdrożenia we flocie.

Instalacja i aktywacja są rozdzielone. Instalacja weryfikuje hasz archiwum, instaluje je w świeżym katalogu równorzędnym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje kompletne potwierdzenie instalacji. Nie naprawia ona działającego wydania w miejscu. Zależności natywne muszą być budowane i testowane pod kątem systemu operacyjnego, architektury i środowiska uruchomieniowego Node docelowego hosta; zamrożone środowisko z macOS nie jest pakietem dla systemu Linux.

Demon, który nadal jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu przy pełnej aktualizacji węzła. Najpierw zbierz dokładną inwentaryzację działających i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, albo dostarczyć odwracalny kontrakt powiązania z frameworkiem. Zweryfikuj zarówno powiązanie kandydata, jak i przywrócenie poprzedniego powiązania na odizolowanych kopiach przed przystąpieniem do prac utrzymaniowych. Podczas wycofywania zmian zachowuj wydania aplikacji, poświadczenia oraz dane; nigdy nie odtwarzaj starej bazy replikacji na wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje rozruchowe aplikacji działających wcześniej online, korzystając z odizolowanego czytnika kandydata, obsługującego pliku wykonywalnego Node, argumentów preload, katalogu roboczego oraz środowiska prywatnego. Niepowodzenie odczytu blokuje przejście przed zatrzymaniem jakiegokolwiek procesu lub zmianą powiązania zależności; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentaryzacji ani w potwierdzeniach odzyskiwania. Identyczne ścieżki rozruchowe są sprawdzane raz, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami powiązań i kondycji. Całkowity limit czasu na odczyt wynosi dwie minuty. Sprawdza to moduł ładujący względem bieżących powiązań aplikacji, lecz nie zastępuje testowania powiązań kandydata na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj pełny fizyczny graf zależności npm, a także hasze pakietów i natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node posiada wbudowany moduł o tej samej nazwie; manifest podstawiający moduł wbudowany może przejść kontrolę haszy, a zawieść przy imporcie takim jak `process/`. Przechowuj weryfikator oraz migawkę zależności każdej rejestracji razem z jej artefaktami i odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Zweryfikuj kondycję, uwierzytelnianie RPC oraz postęp replikacji każdej wcześniej działającej aplikacji, zanim przejdziesz do kolejnego węzła. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po oddzielnie przygotowanym przejściu stałego właściciela; zwykła aktualizacja pakietu nie zmienia po cichu własności procesu ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj kontroler master i węzły niezależnie. Nowe kontrolery master dołączają wersjonowane potwierdzenie z polami `committedIds` i `discardedIds`; stare węzły ignorują dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia odbioru, zapisując je jako niezweryfikowane. Worker, który jedynie wypycha dane do niestandardowego odbiornika, musi obsługiwać uwierzytelnione pobieranie przed aktualizacją swojego kontrolera. Przed przejściem do kolejnego etapu wdrożenia sprawdź aktualny stan siatki (mesh) oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo dopisywane wpisy używają w komunikacji sieciowej trwałej, losowej epoki bufora oraz sekwencji. Nowa lokalna baza danych nie może więc kolidować w rejestrze kontrolera master z identyfikatorami z poprzedniej bazy. Potwierdzenie z innej epoki jest odrzucane. Odtworzenie migawki bazy danych nie jest równoznaczne z utworzeniem nowej bazy: odtwarzaj cały jej stan razem i koordynuj ponowne odtworzenie z kontrolerem master. Nie kopiuj tabel ani nie resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron, opartego na Titan i Kysera. Zmiany schematu i historia migracji są zatwierdzane razem. Migracja jest addytywna i nie ma destrukcyjnego automatycznego wycofywania. Starsze kontrolery master mogą potwierdzać partie z nowych węzłów, ale ich potwierdzenia pozostają niezweryfikowane. Gdy węzeł zacznie emitować identyfikatory kwalifikowane epoką, obniżenie wersji jego pliku binarnego wymaga jawnego planu zgodności: starszy producent wróciłby do numerycznych identyfikatorów i mógłby ponownie wysłać oczekujący wpis pod innym kluczem rejestru. Kontrole zgodności backendu obejmują rejestry migracji zarówno kontrolera master, jak i lokalnego węzła. Migracja kontrolera master `014_replication_receipts` oznacza wyniki historyczne jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie da się wiarygodnie wywnioskować. Rejestr deduplikacji ma okno retencji; nie jest to nieograniczone archiwum gwarantujące dostarczenie dokładnie jeden raz.

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host z systemem Linux może otrzymać zakwalifikowanego operatora
oraz plan hosta, podczas gdy jego bieżące usługi nadal działają. Dostarczanie
i aktywację traktuj jako osobne zatwierdzenia. Używaj konta administratora
i zachowuj oryginalne identyfikatory skrzynek odbiorczych, skróty manifestów
oraz zatwierdzenia dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Polecenie odczytuje rekord kontrolera bez łączenia się z węzłem. |
| Przyjęcie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogu oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | Operacja `review` zwraca skrót. Operacje `install` oraz `inspect` wymagają tego skrótu i oryginalnego manifestu. Instalacja nie zmienia wyboru środowiska uruchomieniowego. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka odbiorcza i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy uzyskany z `review`. Użyj go dla `operator` lub `plan`, a także do późniejszych poleceń `inbox-status` lub `inspect`. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu**, jej manifestu, zatwierdzenia odbiorcy oraz rewizji natywnego wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczbę aplikacji i kontenerów. |
| Obserwacja bezpośredniego przełączenia | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Inspekcja zachowanych podglądów środowiska uruchomieniowego lub wznowienie obserwacji po utracie połączenia SSH/kontrolera bez zatrzymywania obciążeń ani ponawiania `apply`. |

Są to nazwy poleceń. Sprawdź wymagane dane wejściowe za pomocą `--help` przypiętego CLI.
Jedynie operacja `apply` przejścia może zażądać zatwierdzonego przełączenia. Zarówno `apply`,
jak i `recover` wymagają oryginalnego skrótu przygotowania w `--review`, oprócz
skrótu odbiorcy w `--recipient-review`.

W przypadku bezobsługowej, bezpośredniej podmiany na zimno A→C wszystkich trzech ról
w systemie Linux systemd (w tym systemd 249, z dosłownymi argumentami `systemd-run`)
użyj `xec update deploy <policy>` lub `xec update host-auto <policy>`, gdy kandydat C
ogłasza `directPairRestartProtocol: 1` (zakwalifikowany na Node `22.23.4` lub `24.10.0`
z dwoma kolejnymi potwierdzeniami natywnej kompilacji `[A, C]`, po przećwiczeniu
automatycznego wycofania po 3 nieudanych sprawdzeniach kondycji w czasie co najmniej 30 s).
Użyj `xec host-client`, aby wygenerować program uruchamiający o uprawnieniach `0700`,
który zrzuca uprawnienia root przez `runuser` dla wybranego CLI konta usługi.

**Jeśli odpowiedź zaginie**, zachowaj tę samą skrzynkę odbiorczą. Przy instalacji odbiornika
użyj `receiver inspect`. Przy pasywnym dostarczaniu porównaj `delivery inbox-status`
z `delivery inspect`. W przypadku przejścia sprawdź `system-transition status` /
`observe` oraz oryginalne potwierdzenia instancji i operatora przed rozważeniem
odzyskiwania. Wysłanie kolejnego żądania apply może przerwać przełączenie, które jest już w toku.

### Gdzie host przejmuje kontrolę {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` weryfikuje zarejestrowany
punkt końcowy, konto oraz fizyczną instancję przed odebraniem plików.
Polecenie `omnitron service system-preview` odczytuje oba zachowane podglądy
środowiska uruchomieniowego w kontekście konta usługi, a `omnitron service system-transition`
(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`,
`resume-forward`, `verify-forward`) nadzoruje zatwierdzone przejście pary systemd.
Uzgodnienie stanu po stronie hosta pozwala zbadać przerwaną operację.
Rozruch w przód po zewnętrznej podmianie wymaga osobnego skrótu `review-forward`.
`omnitron service system-transition-worker` to ukryty proces roboczy
uruchamiany przez mechanizm przejścia. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hostów 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
[przewodnik wdrażania](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) oraz
[przewodnik pojemności klastra](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md),
aby poznać dane wejściowe kwalifikacji, warunki dopuszczania, polityki pojemności replik oraz procedury odzyskiwania.

### Pojemność klastra i kroczące dopuszczanie wdrożeń {#cluster-capacity-and-rolling-admission}

Zadeklaruj opcjonalne pole `capacity` (`StackCapacity`) dla stosu w pliku `omnitron.config.ts`,
aby obliczać wymaganą liczbę replik (`serving + reserveNodes` na podstawie szczytowej liczby
połączeń, szczytowej liczby żądań na sekundę i zapasu mocy) oraz opcjonalny minimalny
koszt hosta. Kroczące wdrożenia klastrowe zatrzymują się automatycznie, jeśli pozostaje
mniej niż `required - 1` innych gotowych hostów (z obserwacjami nie starszymi niż `<= 30s`),
nadają priorytet właścicielowi migracji, a w dalszej kolejności potwierdzonym pustym lub
zatrzymanym slotom oraz przypinają przydział baz danych Redis dla całego stosu przed
wyborem na poziomie poszczególnych węzłów. Inspekcję i przygotowanie zmian wykonaj za pomocą
`omnitron topology capacity <project> <stack> [--draft]`.

## Wzorce wieloregionowe {#multi-region-patterns}

Użyj odrębnego identyfikatora klastra oraz osobnej bazy danych organu decyzyjnego
dla każdego niezależnego regionu. Pojedyncza płaszczyzna sterowania obejmująca
wiele regionów wymaga, aby każdy uczestnik był w stanie połączyć się z tą samą
zapisywalną instancją główną w ramach budżetu czasowego swojej dzierżawy. Niezależnie
administrowane węzły mogą korzystać z inwentarza floty oraz replikacji bez
dołączania do klastra.

## Utrata łączności i przełączenie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczne uprawnienia, gdy odnowienie nie powiedzie się
lub minie lokalny termin ważności. Proces roboczy, który nie może odczytać danych
z autorytatywnej instancji głównej, odrzuca nowy efekt zatrzymania. Rezerwowa instancja
tylko do odczytu nie może autoryzować zatrzymania. Po odtworzeniu bazy danych porównaj
przywróconą historię dzierżaw z epokami zaakceptowanymi przez odbiorców. Starsza epoka
lub sprzeczna inkarnacja w tej samej epoce wymaga uzgodnienia stanu. Zachowaj
dotychczasowych właścicieli aplikacji i sprawdź potwierdzenia węzłów przed ponowieniem
częściowo wykonanej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| --- | --------- |
| Sprawdzenie stanu klastra | `omnitron cluster status` |
| Oddanie bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Rejestracja węzła | `omnitron node add --name N --host H ...` |
| Sprawdzenie wszystkich węzłów | `omnitron node check` |
| Wyświetlenie członków floty i blokad | `omnitron fleet list` |
| Nałożenie blokady przydziału (opróżnianie / drain) | `omnitron fleet drain <member-id> [--apply]` |
| Wznowienie opróżnionego członka | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Zwolnienie opróżnionego członka będącego offline (administrator) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Łączność poszczególnych węzłów | `omnitron node check <id>` |
| Test dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgodnienie metryk procesów roboczych | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako upoważnienia do późniejszego efektu.** Wymagaj
  bieżącej epoki na poziomie transakcji bazodanowej lub zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.** Wszyscy
  kandydaci muszą korzystać z jednego zapisywalnego organu decyzyjnego, którego odtwarzanie zachowuje epoki.
- **Mieszanie starszego głosowania peerów z dzierżawami PostgreSQL.** Przeprowadź wszystkich
  włączonych uczestników przez zatwierdzony plan przed dopuszczeniem skoordynowanej pracy.
- **Usuwanie wygasłych wierszy dzierżaw.** Resetuje to epoki odgradzania; zwalniaj własność
  bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokady.** Skonfiguruj skończone limity czasu
  pozyskiwania z puli; operacje dzierżaw już ograniczają zapytania SQL oraz czas oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskim opóźnieniu.** Jest to replikacja
  wsadowa o nominalnym cyklu pobierania z węzła master co 15 s. Do koordynacji między demonami
  w czasie rzeczywistym używaj bezpośredniego RPC do odpowiedniej usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle slave i oczekiwanie propagacji zmian.**
  Węzły slave są podrzędne względem konfiguracji mastera. Zmiany zostaną nadpisane
  przy kolejnej synchronizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce klastra
  w systemie
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
