---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster i flota"
description: "Omnitron wielowęzłowy — wybór lidera, replikacja stanu i operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# Klaster i flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, koordynują je dwa
podsystemy: **klaster** (wybór lidera, spójność płaszczyzny sterowania)
oraz **flota** (inwentarz węzłów, zapytania międzywęzłowe).

Ta strona opisuje oba te podsystemy. Operatorzy pojedynczego węzła mogą ją pominąć — żaden
z tych mechanizmów nie działa bez ustawienia `cluster.enabled: true` ani bez
zarejestrowanych węzłów floty.

Zweryfikowano na podstawie `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Wizualne wprowadzenie do pojęć takich jak owner, guardian, topologia węzłów oraz terminologii Console
znajdziesz w [przewodniku po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ------- | --------- | -------------------- |
| Klaster | Lider / obserwator w małej grupie demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe na flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Replikacja wsadowa między demonami | `OmnitronSync` |

Demon w roli `role: master` pełni funkcję płaszczyzny sterowania. Demon w roli
`role: slave` działa autonomicznie i synchronizuje stan z powrotem do węzła master przez
`OmnitronSync`. Opcjonalna koordynacja klastra obserwuje aktualnego posiadacza dzierżawy bazodanowej za pośrednictwem
`OmnitronCluster`; nie przenosi ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Zastosowanie |
| ------------ | ------------ |
| Pojedyncza maszyna, brak wymagań HA | Żadne z nich — domyślna rola `role: master`, bez klastra |
| Wiele maszyn, brak koncepcji lidera (każdy demon niezależny) | Flota — rejestracja węzłów i zapytania między nimi |
| Wiele kontrolerów wymagających wspólnej obserwacji uprawnień | Opcjonalna koordynacja przez dzierżawę w PostgreSQL; efekty zewnętrzne nadal wymagają blokowania (fencing) po stronie odbiorcy |
| Wiele regionów z autonomicznymi węzłami brzegowymi synchronizującymi się do centralnego mastera | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja oparta na PostgreSQL jako źródle autorytetu {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` zapisuje tożsamość kontrolera, nową inkarnację dla
każdego cyklu życia procesu, trwałą epokę dziesiętną oraz czas wygaśnięcia mierzony przez PostgreSQL.
Migracja `016_cluster_lease` tworzy tę tabelę za pośrednictwem fasady migracji Omnitron.
Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to wcześniejszą implementację wyborów równorzędnych (peer-election). `requestVote` oraz
`leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie może ogłosić się
liderem, zmienić kadencji ani wstrzymać wyborów. Wszystkie pozostałe metody RPC klastra
wymagają uwierzytelnionych uprawnień.

Pozyskanie oraz odnowienie dzierżawy zatwierdzane są synchronicznie. Kandydaci serializują dostęp przez ten
sam wiersz bazy danych; oddanie dzierżawy zachowuje epokę zamiast jej usuwania.
Nowy właściciel otrzymuje wyższą epokę. Wygasłe nadanie nie może zostać odnowione, a poprzedni
właściciel nie może zakończyć dzierżawy swojego następcy. Łańcuchy dziesiętne zachowują epoki przekraczające
bezpieczny zakres liczb całkowitych w JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazodanowy](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy kandydaci muszą korzystać z tej samej bazy danych z prawem zapisu. Jej polityka odtwarzania/przełączania awaryjnego
musi zachowywać zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie
niezależne kworum Raft ani replikowany dziennik poleceń Omnitron.

### Autorytet i blokowanie efektów (effect fencing) {#authority-and-effect-fencing}

Worker dopuszcza zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu podpisu Ed25519
kontrolera oraz odczytaniu bieżącej dzierżawy na instancji głównej PostgreSQL z prawem zapisu.
Podpisany plan wiąże przypisany klaster i węzeł, projekt źródłowy i stos, rewizję
owner, generacje aplikacji, niezmienne identyfikatory kontenerów oraz czas wygaśnięcia. Worker
zapamiętuje najwyższą zaakceptowaną epokę w swoim trwałym stanie. Ponownie weryfikuje uprawnienia
pomiędzy zamknięciem aplikacji, wycofaniem infrastruktury i usunięciem kontenerów.
Utrata dzierżawy może pozostawić stos zatrzymany częściowo. Przed kontynuacją sprawdź wynik dla poszczególnych węzłów i uzyskaj świeży
plan od bieżącego lidera. Praca przyjęta przed transferem może zostać
dokończona. Nieosiągalny węzeł pozostaje niepotwierdzony.

Dla efektów wykonywanych w ramach tej samej transakcji PostgreSQL użyj `PostgresLeaseStore.withLease`.
Protokół odbiorcy obsługuje operacje `stack.stop` oraz `stack.resume-installed`.
Odzyskiwanie wiąże ostatnie zatrzymanie węzła, generacje aplikacji, zachowane wydanie, konfigurację
uruchomienia oraz rozmieszczenie (placement) z nową podpisaną operacją. Każdy węzeł sprawdza aktywną
dzierżawę przed otwarciem swojego ownera oraz przed zleceniem każdego uruchomienia. Uruchomienie już
przyjęte może zakończyć się mimo przekazania przywództwa. Kolejne uruchomienia wymagają aktualnych
uprawnień. Plan odzyskiwania ma pięciominutowe okno przyjęcia. Nowe wdrożenia i udostępnianie infrastruktury wymagają osobnych adapterów
odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications). Przełączanie awaryjne ze stanem wymaga dodatkowo
blokady (fence) egzekwowanej przez usługę danych. Zobacz [bramki wydania](./release-readiness.md).

Kontroler ogranicza lokalną świeżość od momentu **przed** wysłaniem żądania do bazy danych, używając
czasu monotonicznego oraz strażnika wygaśnięcia według zegara ściennego na wypadek uśpienia hosta. Opóźniona odpowiedź
nie może rozpocząć nowego pełnego czasu życia. Awaria bazy danych, utracone odnowienie lub wygasłe
potwierdzenie zmienia kontroler w obserwatora. Oczekujące żądania nie mogą go przywrócić
po zamknięciu ani po ustąpieniu zleconym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` we wspólnej bazie danych będącej źródłem autorytetu.
Skonfiguruj środowisko usługi demona zmienną `OMNITRON_CLUSTER_DATABASE_URL`.
Nadaj kontrolerom uprawnienia `SELECT`, `INSERT` oraz `UPDATE` w tabeli `titan_database_leases`.
Workery wymagają wyłącznie `SELECT`. Połączenia zdalne wymagają `sslmode=verify-full`.
Stosuj politykę przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy dzierżawy.

Ustaw poniższe pola w prywatnym pliku `$OMNITRON_HOME/config.json` danej instancji.
Używaj tego samego identyfikatora klastra u wszystkich uczestników oraz unikalnego, stabilnego identyfikatora odbiorcy dla każdej
instalacji. Przypnij pasujące `nodeId` każdego celu w jego topologii stosu. Adres
węzła może zmieniać się niezależnie od tożsamości, która zaakceptowała alokację.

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
heartbeat. Kontrolery potrzebują także lokalnej tożsamości floty na potrzeby wyborów. Trwałe przypisanie
workera odrzuca brakującą konfigurację lub inną tożsamość podczas restartu.
Zwykłe floty z pojedynczym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Uprawnienia | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna uprawnień, epoka, obserwowany lider i świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, oddanie bieżącej epoki i odczekanie jednego interwału dzierżawy przed ponowną rywalizacją |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Informacja, czy ten kontroler ma obecnie potwierdzone świeże nadanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w `fencedOperations`.
W automatyzacji używaj `omnitron --json cluster status`. Pole `participant` rozróżnia
kontroler, przypisanego workera i samodzielnego demona. Workery zgłaszają swoją przypisaną
tożsamość. Starszy peer bez usługi diagnostycznej zwraca nieznane uczestnictwo
oraz niezerowy kod wyjścia CLI. Kontrola wstępna odzyskiwania oddzielnie weryfikuje możliwości
właściciela procesu oraz zachowane dowody.
Pole `term` to dziesiętny łańcuch epoki lub `null`, gdy nie zaobserwowano żadnego autorytetu.
Wygasła obserwacja nie ma pola `leaderId`. Dawne pole `votedFor` zostało usunięte.
CLI raportuje ten sam autorytet i te same przyczyny, które trafiają do diagnostyki węzła w Console.

Jeśli zakończenia dzierżawy nie uda się potwierdzić, ustąpienie zgłasza błąd; lokalny
kontroler pozostaje zdegradowany, a dzierżawa w bazie danych wygasa w zwykłym trybie. Nigdy nie
zakłada się, że inny kontroler przejął już rolę. Zamknięcie procesu również
unieważnia oczekujące wyniki pozyskania lub odnowienia przed oddaniem uprawnień.

### Granica aktualizacji {#upgrade-boundary}

Przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt wycofania
przed podmianą backendu. Istniejące procesy master/slave nie wymagają włączonej koordynacji
klastra. Nie mieszaj starszych kontrolerów wyborów równorzędnych i kontrolerów dzierżawy
we włączonej płaszczyźnie sterowania: wyłącz starszy mechanizm wyborów na wszystkich
uczestnikach przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana
ani nie przenosi działających obciążeń, ani nie dowodzi bezpieczeństwa przełączania awaryjnego ze stanem.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy mechanizm śledzenia skrótów konfiguracji po pomyślnym uruchomieniu klastra na kontrolerze.
Mechanizm ten udostępnia funkcje pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja
plików ekosystemu między kontrolerami nie jest podpięta pod start demona. Zweryfikowane
deklaracje należy wdrażać niezależnie na każdym kontrolerze.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Jest to pojęcie odrębne od klastra. Flota to dowolny zbiór zarejestrowanych węzłów;
nie wymagają one wyboru lidera.

| Metoda | Uprawnienia | Efekt |
| ------ | ----------- | ----- |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według identyfikatora |
| `getSummary()` | viewer | Zagregowana kondycja i liczniki |
| `registerNode(registration)` | operator | Dodanie węzła do floty |
| `removeNode({nodeId})` | operator | Usunięcie węzła |
| `setRole({nodeId, role})` | operator | Awansowanie / degradacja |
| `drainNode({nodeId})` | operator | Nałożenie blokady alokacji dla punktu końcowego (`{ success, drainRevision }`); działające procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | operator | Zdjęcie blokady alokacji, gdy heartbeat węzła jest świeży (`<= 30s`), a `drainRevision` jest zgodne |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Zdjęcie blokady alokacji dla węzła offline i oznaczenie go jako offline |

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

`FleetSummary` raportuje także `drainingNodes` obok liczników węzłów online i offline. Wstrzymanie przyjmowania (draining) blokuje nowe alokacje dla dokładnie tego punktu końcowego (`host` bez uwzględniania wielkości liter + `port`), dzięki czemu kolejne rozmieszczenia go pomijają, podczas gdy działające obciążenia pozostają aktywne do momentu jawnej migracji lub zatrzymania.

### Żywotność floty {#fleet-liveness}

Harmonogram węzła master aktualizuje własny zapis w rejestrze w skonfigurowanym interwale kontroli kondycji. Dane o kondycji i łączności zdalnych maszyn pochodzą z testów wykonywanych wobec zgłoszonych węzłów oraz z uwierzytelnionych obserwacji sieci mesh. Wywołujący nie może zaktualizować stanu żywotności dowolnego węzła przez samo podanie jego identyfikatora.

Próg wykrywania niedostępności we flocie określa wartość
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje rejestr działający na żywo; `OmnitronNodes` utrzymuje
**zadeklarowany inwentarz** (zadeklarowane węzły, poświadczenia SSH,
historia kondycji). Zakresy obu usług częściowo się pokrywają, ale służą innym celom.

Główne kategorie metod:

- **Inwentarz**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Łączność**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Konfiguracja testów**: `getCheckConfig`, `setCheckConfig`
  (limity czasu ping/SSH/omnitron).

### Paski dostępności (uptime bars) {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca
historyczne dane o kondycji pogrupowane w przedziały czasowe. Aplikacja webowa wykorzystuje
je do wyświetlania zielono-żółto-czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| -------- | ----------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako ułamek z zakresu `0.0–1.0`.
(Worker monitora kondycji w demonie utrzymuje dłuższe
okno retencji — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — jednak parametry te dotyczą przechowywania wyników testów, a nie domyślnego
okna czasowego tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły podrzędne (slave) lokalnie zbierają metryki, logi, ślady (traces) oraz zdarzenia alertów. Węzeł główny (master) co 15 sekund pobiera partie danych przez uwierzytelnione połączenie Netron, przetwarza je (ingest), a następnie potwierdza identyfikatory przyjęte, zduplikowane lub jawnie odrzucone. Wpisy zakończone niepowodzeniem pozostają w kolejce oczekujących.

| Metoda | Działanie |
| ------ | ------ |
| `drainBuffer({limit?})` | Po stronie węzła podrzędnego: pobiera oczekujące dane bez czekania na okresową synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwalnia identyfikatory i zapisuje wynik jako zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzone rozmiary w bajtach i wiek kolejki, trwała historia potwierdzeń, ciągły postęp oraz odnotowane straty |

W przypadku zachowanej historii należy użyć metod `readUnverifiedMetrics` oraz `acknowledgeReconciliation` poprzez [uzgadnianie po stronie kontrolera](#reconcile-historical-metric-receipts). Metody przeznaczone wyłącznie do komunikacji maszynowej, `issueAlertDrill` i `inspectAlertDrill`, realizują stronę roboczą (worker) procesu [ćwiczeń dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

W przypadku zarejestrowanych węzłów kontroler zawsze otwiera tunel SSH Xec do demona i przekazuje swój token typu bearer wyłącznie na numeryczny adres nasłuchu pętli zwrotnej (loopback). Sam osiągalny publiczny port TCP pozwala jedynie na sondowanie żywotności (liveness probe). Wbudowany mechanizm nawiązywania połączeń sieci mesh wystawia dla każdego węzła pięciominutowe poświadczenie z rolą `service_role`. Odnawia je u tego samego węzła równorzędnego Netron na 30 sekund przed wygaśnięciem, łącząc współbieżne wywołania i odczyty sygnałów heartbeat. Tunel SSH oraz trwające operacje pozostają nienaruszone. Węzeł niezależnie weryfikuje podpisaną tożsamość oraz jej czas wygaśnięcia przy każdym wywołaniu.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie wstrzymuje wysłanie oczekującej operacji i powoduje ponowne połączenie ze świeżym poświadczeniem; nie ponawia ono mutacji aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, natomiast przekroczenie czasu warstwy transportowej nie zakłada błędu sekretu. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError` bez ujawniania samego materiału poświadczeń. CLI oraz Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Podczas wdrażania wygasania tokenów dla poszczególnych wywołań należy najpierw zaktualizować węzeł master przed węzłami podrzędnymi: starsze węzły master nie potrafią odnowić tożsamości przyjętego węzła. Niestandardowy mechanizm nawiązywania połączeń może dostarczać `refreshCredential` oraz `expiresAt`; nieodnawialne poświadczenia wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może jedynie sondować żywotność, ale nie może replikować danych.

Uwierzytelnianie w sieci mesh wymaga od zdalnego demona potwierdzenia podmiotu `service_role` o skończonym czasie ważności. Sygnał ping dowodzi jedynie osiągalności. Odczyt wersji wydania na potrzeby dopuszczenia do sieci, odpytywanie skrzynki wychodzącej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego partnera. Wiele zarejestrowanych identyfikatorów węzłów wskazujących ten sam adres demona sprawia, że adres ten pozostaje niedostępny do sterowania do czasu usunięcia niejednoznaczności wpisów.

Wdrożenia stosów wykorzystują identyczny host demona, port oraz opcjonalny identyfikator węzła przypisane w rejestrze jak sieć mesh. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie przed wysłaniem polecenia przez SSH.

Podczas inicjalizacji SSH porównaj zaobserwowany odcisk klucza hosta z niezależnie zaufaną kopią przed jego zatwierdzeniem. Automatyzacja używa przypisanego pinu dla dokładnego hosta, portu SSH i użytkownika. Bez pinu Xec wymaga istniejącego pasującego wpisu w pliku `known_hosts` konta kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim otrzyma poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Zaprojektowana z myślą o replikacji **ostatecznie spójnej (eventually consistent)**:
- Węzły podrzędne buforują włączone kategorie danych w lokalnej bazie SQLite w trybie WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może wymusić usunięcie najstarszych niedostarczonych wpisów; straty te są odnotowywane.
- Pobieranie przez węzeł główny jest wznawiane po ponownym uwierzytelnionym połączeniu; nieudane wpisy pozostają w buforze.
- Ponowne próby połączenia wykorzystują wykładnicze wycofywanie (exponential backoff); procesy aplikacji działają dalej niezależnie.
- Idempotentne partie danych — bezpieczne do ponawiania.
- Rozwiązywanie konfliktów: w przypadku konfiguracji wygrywa znacznik czasu węzła głównego; dane z węzłów podrzędnych działają w trybie wyłącznie dopisywania (append-only).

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

Jeśli węzeł główny jest offline, aplikacje na węzłach podrzędnych działają dalej niezależnie. Replikacja przechowuje dane aż do skonfigurowanego limitu bufora. Po powrocie węzła głównego oczekujące dane są opróżniane w kolejnych cyklach; status zachowuje również dowód ewentualnych strat.

### Osobny odczyt połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz widok szczegółów węzła w Console stosują tę samą interpretację poprzez bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/sync-reading`:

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

Połączony kanał RPC dowodzi jedynie osiągalności, a nie replikacji. Zanim węzeł główny zaraportuje postęp, wymagany jest świeży status. Pusta kolejka jest opróżniona; niedawne potwierdzenie przy świeżej kolejce oznacza, że węzeł nadąża na bieżąco. Stare oczekujące dane oznaczają nadrabianie zaległości, a kolejka bez niedawnego potwierdzenia wskazuje na opóźnienie. Czasy trwania mierzone są na węźle źródłowym, dzięki czemu rozbieżność zegarów między hostami nie generuje pozornych opóźnień.

Nowe węzły raportują dokładny rozmiar ładunków UTF-8 w bajtach. `bufferSize` obejmuje oczekujące ładunki; `retainedBufferSize` uwzględnia ponadto zwolnione wpisy oczekujące na wygaśnięcie retencji. Żadna z tych wartości nie odzwierciedla rozmiaru plików bazy SQLite, jej indeksów ani dziennika WAL w systemie plików. Pojedynczy rekord utrzymywany przez wyzwalacze transakcyjne w połączeniu z wyszukiwaniem indeksowanym dostarcza status bez skanowania całej kolejki przy każdym odpytaniu. Starsze schematy korzystają z pomiarowego mechanizmu awaryjnego.

Opcjonalny obiekt `evidence` przetrwa wymianę demona oraz standardową retencję:

| Pole | Znaczenie |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; brak jakichkolwiek gwarancji dla wcześniejszych danych |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągły zakres sekwencji, które nie są już oczekujące; może obejmować odrzucenia lub usunięcia z bufora |
| `committedThrough` | Ciągłe trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone przez początkowe zatwierdzenie w bazie danych lub późniejsze uzgodnienie powiązane z ładunkiem |
| `discardedRows` | Trwale odrzucone wpisy usunięte z kolejki po zapisaniu faktu odrzucenia |
| `unverifiedRows` | Wpisy zwolnione bez trwałego dowodu zapisu ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Zapisane znaczniki czasu dla potwierdzonych zatwierdzeń oraz znanych strat |
| `reconciliation` | Późniejsze pola `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje tę zapisaną epokę od `firstTrackedId`. Starsze buforowane wiersze mogą mieć wartość `syncOutcome = NULL`, ponieważ ich odbiornik pochodzi sprzed wprowadzenia rozliczania potwierdzeń. Ten brak wartości nie dowodzi ani trwałego zapisu, ani utraty; znajdują się one poza tą granicą uzgadniania i nie są po cichu certyfikowane.

Te pola sekwencji są ciągami znaków, co pozwala zachować pełną precyzję liczb całkowitych. Granica przed pierwszym śledzonym wpisem oznacza, że nie udowodniono jeszcze żadnego ciągłego potwierdzenia. Liczniki odnoszą się do wskazanej epoki śledzenia. Straty pozostają widoczne nawet wtedy, gdy kolejka stanie się pusta; restart ani przebieg retencji nie mogą ich wymazać.

Węzeł główny zapisuje wynik każdego potwierdzenia w tej samej transakcji co same dane. Utracona odpowiedź oraz powtórzona partia zachowują ten wynik: wcześniejsze odrzucenie nigdy nie staje się zatwierdzonym duplikatem. Jeśli zapisanie odrzucenia nie powiedzie się, źródło pozostawia ten wpis w stanie oczekującym. Począwszy od migracji `015_persistent_metrics`, metryki są zapisywane za pośrednictwem adaptera PostgreSQL pakietu Titan w tej samej transakcji. Pomyślne potwierdzenia dowodzą zatem zatwierdzenia zarówno ładunku, jak i wpisu w rejestrze potwierdzeń. Pierwotny znacznik czasu pomiaru oraz uwierzytelniony węzeł źródłowy są zachowywane.

Na zaktualizowanych demonach podrzędnych adapter SQLite pakietu Titan zapisuje historię wykresów oraz skrzynkę wychodzącą replikacji w jednej transakcji. Nieudany zapis do skrzynki wychodzącej wycofuje obie operacje; ponowne próby z tymi samymi identyfikatorami próbek nie dodają duplikatów do kolejki. Zastępuje to znacznik odpytywania (watermark), który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa niedostarczonych wpisów ze skrzynki wychodzącej.

Historyczne wpisy `unverifiedRows` nie są automatycznie awansowane podczas aktualizacji. Starszy cel działający w pamięci mógł odebrać wartości bez trwałego zapisania ich oryginalnych próbek. Starsze węzły mogą natychmiast otrzymywać nowe trwałe potwierdzenia, ale wymagają własnej aktualizacji backendu, aby uzyskać atomową lokalną skrzynkę wychodzącą. Limity bufora oraz liczniki znanych strat nadal obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj polecenia `omnitron --json node reconcile <node>`, aby sprawdzić zachowane, zwolnione wpisy metryk. Dodaj flagę `--restore`, jeśli zamierzasz naprawić zidentyfikowaną historię. Strony są ograniczone liczbą wpisów oraz rozmiarem w bajtach, utrwalają epokę i granicę źródła oraz zwracają kursor oparty na kluczach (keyset cursor). Zwykłe zbieranie danych oraz replikacja działają dalej niezależnie.

Próbka pasuje wyłącznie wtedy, gdy zgadzają się nazwa metryki, aplikacja, węzeł źródłowy, etykiety, oryginalny znacznik czasu oraz wartość. Próbkowane ponownie wykresy nie są dokładnymi próbkami źródłowymi. Ponowne użycie tożsamości z inną zawartością powoduje niepowodzenie transakcji. Brakująca historia jest przywracana przy użyciu tej samej stabilnej tożsamości próbki oraz adaptera PostgreSQL pakietu Titan, co podczas zwykłego przetwarzania przychodzącego. Przywrócenie starego punktu nie zastępuje najnowszej wartości wskaźnika typu gauge.

Dziennik `sync_reconciliations` węzła głównego rejestruje nowy dowód `present` lub `restored`, skrót (hash) ładunku, tożsamość próbki, epokę źródła, oryginalny wynik w rejestrze potwierdzeń, identyfikator potwierdzenia oraz czas weryfikacji. Przywrócone próbki, dowody i liczniki podsumowujące są zatwierdzane razem. Pierwotne stwierdzenie `sync_ingested` jest zachowywane: dzisiejsza naprawa nie dowodzi, że starszy odbiornik zatwierdził dane przy pierwotnym dostarczeniu.

Po stronie źródła dowód musi pasować do wciąż zachowanego niezmiennego ładunku oraz epoki. Jego dziennik, zmniejszenie licznika `unverifiedRows` oraz zwiększenie licznika `committedRows` są zatwierdzane w jednej transakcji SQLite WAL/FULL. Potwierdzenie rezerwuje zapis w SQLite przed odczytem migawki źródła, dzięki czemu współbieżne bieżące przetwarzanie nie może unieważnić odroczonego podniesienia blokady z odczytu do zapisu. Pierwotne pola `syncOutcome` i `syncedAt` pozostają bez zmian. Powtórzone strony i utracone odpowiedzi nie mogą zliczyć ani przywrócić wpisu dwukrotnie. Po wystąpieniu błędu należy ponowić próbę z tym samym kursorem; nie jest wymagane resetowanie kolejki ani odtwarzanie bazy danych. Inne kategorie, usunięte ładunki, odrzucone wpisy, sprzeczna zawartość oraz inna epoka nie mogą być certyfikowane tą ścieżką odzyskiwania metryk.

Opcjonalny dziennik posiada własną historię `sync_reconciliation_migrations` chronioną sumami kontrolnymi, korzystającą z publicznego mechanizmu uruchamiania migracji Omnitron poprzez Titan/Kysera. Dodaje on dwie tabele i pozostawia główny rejestr bez zmian. Zweryfikowany worker zbudowany z tego samego kodu może uzgodnić starszy węzeł równolegle z działającym demonem, bez zmiany własności aplikacji ani jednostek usługowych. Przypnij i zweryfikuj workera, użyj istniejących natywnych zależności węzła i najpierw przetestuj ponowne otwarcie jego bazy danych za pomocą starszego środowiska uruchomieniowego. Standardowe CLI korzysta z RPC i nigdy nie instaluje workera w sposób niejawny.

Przywracanie respektuje ustawienie `monitoring.metrics.historyMaxAge`; dane już zatwierdzone, których brakuje po zakończeniu retencji, nie są po cichu wskrzeszane. Dowód rejestruje dawne zatwierdzenie, a nie bezterminowe przechowywanie ładunku ani dostępność replik lub kopii zapasowych. Dzienniki dowodów przechowują skróty i tożsamości niezależnie od retencji wykresów i kolejki, bez pełnych ładunków. Dopóki pozostaje jakakolwiek nierozstrzygnięta luka historyczna lub odnotowana strata, ciągła granica jest zachowawcza i może pozostać na swoim dotychczasowym poziomie. Przesuwa się ona poza tę niepewność dopiero wtedy, gdy wszystkie luki zostaną rozliczone i nie pozostanie żadna znana strata. CLI oraz Console odróżniają liczby zweryfikowane/przywrócone od nierozstrzygniętej historii; nieczytelny dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia sprzed potwierdzeń dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają oryginalnego, trwałego dowodu dostarczenia. Zwykłe
polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny
audyt zachowanej historii pozwala ustalić, co istnieje obecnie, bez przepisywania
pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj następującą kolejność:

1. Zachowaj spójne migawki SQLite na ich macierzystych węzłach, zanim retencja
   kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki i kopie zapasowe
   PostgreSQL; wyklucz bazy walidacyjne oraz syntetyczne rekordy testów typu smoke.
2. Zweryfikuj nakładające się identyfikatory źródeł pod kątem ich pełnej zawartości.
   Połącz powtarzające się migawki według oryginalnej sekwencji bufora lub identyfikatora UUID logu.
   Zapisz skróty plików źródłowych, dokładne przedziały czasowe, liczby wierszy oraz wszelkie brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem miejsca docelowego. Metryka musi być zgodna z oryginalną
   nazwą, wartością, znacznikiem czasu i znormalizowanymi etykietami. Próbkowany ponownie wskaźnik typu gauge nie jest
   oryginalnym pomiarem. Stare logi SQLite zachowywały milisekundy zamiast przesyłanej
   sekwencji mikrosekundowej: porównuj z zachowaną precyzją, uwzględniając
   wszystkie pola strukturalne oraz liczbę identycznych rekordów.
4. Odtwórz wyłącznie brakujące kwalifikujące się rekordy. Funkcja `reconcileHistoryPage` korzysta z
   adaptera transakcyjnego PostgreSQL biblioteki Titan; ładunki, dowody stron i liczniki postępu
   zatwierdzane są wspólnie z trwałymi ustawieniami PostgreSQL. W przejrzanym workerze
   konserwacyjnym jawnie określaj uwierzytelniony transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron.
   Demon nigdy nie instaluje ani nie uruchamia go niejawnie.
5. Powtórz porównanie zawartości w trybie tylko do odczytu po odtworzeniu. Zachowaj migawki oraz
   raport z audytu, w tym wszelkie nierozwiązane zakresy lub ograniczenia precyzji.

Surowe pliki mogą dostarczyć dodatkowych zdarzeń nieobecnych w migawkach bazy danych. Zachowaj
oryginalne pliki na ich hoście, w tym ustalony zakres bajtów dla aktywnych plików.
Importuj tylko rekordy z wiarygodnym bezwzględnym znacznikiem czasu i jednoznaczną tożsamością
zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość strukturalną, jak i czas oraz
komunikat istniejącego zdarzenia: niezgodność metadanych stanowi jawny nierozwiązany przypadek,
a nie zgodę na dodanie duplikatu lub nadpisanie starego wiersza. Linie bez daty
oraz niekompletne rekordy wielowierszowe przechowuj w archiwum; liczba fizycznych wierszy nie oznacza liczby
utraconych zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie na podstawie dodatkowych dowodów tożsamości.
Przykładowo dwa sąsiednie rekordy cyklu życia mogą wskazywać różne wartości `workerId`
w tej samej milisekundzie. Porównaj oryginalne wiersze, ich skróty oraz wszystkie zapisane
pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama różna wartość metadanych nie
rozstrzyga, czy zdarzenie zaginęło, czy to samo zdarzenie zostało przekształcone.

Zapisz zweryfikowane odtworzenie jako nowy obiekt `HistoryManifest` z polem `resolvesGap`:
`sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`), `evidenceDigest` oraz
zwięzłym opisem `explanation`. Odwołanie musi odpowiadać już zweryfikowanemu źródłu w ramach
tego samego węzła i kategorii, ze znaną dodatnią liczbą braków równą oczekiwanej liczbie
nowego źródła. Pierwotny manifest i dowody stron pozostają niezmienione.
Nieznane liczby, zmienione odciski palców, konkurencyjne odtworzenia oraz wygasłe rekordy
nie mogą zamknąć luki. Dopiero końcowa transakcja zawierająca wszystkie oczekiwane wiersze oraz
poprawny łańcuch skrótów ujawnia osobny dowód odtworzenia. Są to nadzorowane
operacje konserwacyjne, a nie nowe wywołanie RPC przyjmujące dowolne flagi rozstrzygające.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp;
`sync_history_pages` przechowuje uporządkowane skróty stron i wyniki zatwierdzeń. Ich osobna
historia migracji z sumami kontrolnymi korzysta z mechanizmu uruchamiania Omnitron/Titan/Kysera. Strony tworzą
łańcuch skrótów, którego końcowy skrót i łączna liczba wierszy muszą zgadzać się z manifestem źródła.
Utracona odpowiedź może ponownie odtworzyć tę samą stronę; zmienione dane, przerwany łańcuch lub
sprzeczna tożsamość przerywają transakcję niepowodzeniem. Częściowy import pozostaje jawnie
oznaczony jako częściowy. Zwykłe pozyskiwanie danych, bieżące wskaźniki gauge, liczniki źródeł i własność aplikacji
pozostają nienaruszone.

Sprawdź pokrycie poleceniem `omnitron node check <node>` lub rozwiń sekcję **Historia sprzed
potwierdzeń · pokrycie i luki** w diagnostyce węzła w Console. Oba widoki odczytują ten sam obiekt
`history` DTO: granice czasowe źródła, wiersze sprawdzone/oczekiwane, liczby obecnych/odtworzonych wierszy,
czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odtworzona
luka wyświetla swoje wyjaśnienie, czas weryfikacji i osobny identyfikator źródła w polu
`resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany
zakres źródła nie poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy
pozostaje nieznana; pusta kolejka nie może zmienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odtwarzanie metryk odrzuca
punkty wykraczające poza jej horyzont historii. Brakujące logi spoza wybranego horyzontu logów
są zliczane jako `expiredRows` i pozostają w zachowanych archiwach źródłowych; nie są one
ponownie wstawiane tylko po to, aby znów zostać usunięte. Dowody zatwierdzenia opisują audyt w
określonym momencie, a nie trwałe przechowywanie każdego ładunku. Kopie zapasowe bazy danych mogą
niezależnie potwierdzać istniejące identyfikatory UUID logów i ich pełną zawartość bez tworzenia
drugiej kopii w aktywnej tabeli.

### Powtarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający plik `package-lock.json` jest instalowany poleceniem `npm ci --omit=dev`; instalator odrzuca każdą zmianę w tym pliku blokady przed opublikowaniem katalogu kandydata. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, ale wersje ich zależności przechodnich nie są zamrożone. Dołączaj i weryfikuj plik blokady podczas przygotowywania powtarzalnego wdrożenia we flocie.

Instalacja i aktywacja są rozdzielone. Instalacja weryfikuje skrót archiwum, instaluje pakiet w nowym sąsiednim katalogu, uruchamia jego interfejs CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej pełne potwierdzenie instalacji. Nie naprawia to działającego wydania w miejscu. Natywne zależności muszą być budowane i testowane pod kątem docelowego systemu operacyjnego, architektury i środowiska uruchomieniowego Node; zamrożone środowisko uruchomieniowe macOS nie jest pakietem dla systemu Linux.

Demon, który wciąż jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu w celu pełnej aktualizacji węzła. Najpierw zbierz dokładny wykaz działających i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, czy też dostarcza odwracalny kontrakt powiązania z frameworkiem. Przed pracami konserwacyjnymi zweryfikuj na odizolowanych kopiach zarówno kandydujące powiązanie, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zmian zachowuj wydania aplikacji, poświadczenia i dane; nigdy nie odtwarzaj starej bazy danych replikacji na wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje rozruchowe uprzednio działających aplikacji za pomocą odizolowanego czytnika kandydata, używanego pliku wykonywalnego Node, argumentów wstępnego ładowania, katalogu roboczego i prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie powiązana; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentarzu ani w potwierdzeniach odtwarzania. Identyczne ścieżki rozruchowe są sprawdzane raz, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami powiązań i kondycji. Odczyt ma łączny limit czasu wynoszący dwie minuty. Weryfikuje to program ładujący względem bieżących powiązań aplikacji, lecz nie zastępuje testowania kandydujących powiązań na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej pełny fizyczny graf zależności npm, a także skróty pakietów oraz natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node posiada wbudowany moduł o tej samej nazwie; manifest podstawiający moduł wbudowany może przejść kontrolę skrótu, a jednocześnie zawieść przy imporcie takim jak `process/`. Przechowuj weryfikator i migawkę zależności każdej rejestracji razem z jej artefaktami oraz odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję, uwierzytelnianie RPC oraz postęp replikacji każdej uprzednio działającej aplikacji. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po osobno przygotowanym przejściu właściciela rezydującego; zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł główny i węzły robocze niezależnie. Nowe węzły główne dołączają wersjonowane potwierdzenie
z polami `committedIds` i `discardedIds`; stare węzły ignorują dodatkowe pole. Nowe węzły
nadal akceptują stare potwierdzenia odbioru, zapisując je jako niezweryfikowane. Worker, który jedynie wypycha dane do niestandardowego odbiornika, musi obsługiwać uwierzytelnione pobieranie przed aktualizacją swojego kontrolera. Przed przejściem do kolejnego etapu wdrożenia sprawdź świeży status sieci mesh oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo dopisywane
wpisy używają w warstwie sieciowej trwałej losowej epoki bufora i sekwencji. Nowa lokalna
baza danych nie może więc kolidować z identyfikatorami poprzedniej bazy w rejestrze węzła
głównego. Potwierdzenie z innej epoki jest odrzucane. Odtworzenie migawki bazy danych nie
jest równoważne utworzeniu nowej bazy danych: odtwarzaj cały jej stan łącznie i
koordynuj ponowne odtwarzanie z węzłem głównym. Nie kopiuj tabel ani nie resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron, opartego na Titan i
Kysera. Zmiany schematu i historia migracji zatwierdzane są wspólnie. Migracja ma charakter
addytywny i nie posiada destrukcyjnego automatycznego wycofywania. Starsze węzły główne mogą potwierdzać
partie nowych węzłów, jednak ich potwierdzenia pozostają niezweryfikowane. Gdy węzeł zacznie emitować
identyfikatory opatrzone epoką, cofnięcie jego pliku binarnego wymaga jawnego planu
zgodności: starszy producent wróciłby do numerycznych identyfikatorów i mógłby ponownie wysłać oczekujący
wpis pod innym kluczem rejestru. Kontrole zgodności backendu obejmują zarówno rejestr migracji
węzła głównego, jak i węzła lokalnego. Migracja węzła głównego `014_replication_receipts`
oznacza historyczne wyniki jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie można wiarygodnie
wywnioskować. Rejestr deduplikacji ma okno retencji; nie jest nieograniczonym
archiwum jednokrotnego dostarczania (exactly-once).

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host z systemem Linux może otrzymać zakwalifikowanego operatora
oraz plan hosta podczas ciągłej pracy jego bieżących usług. Traktuj dostarczenie
i aktywację jako oddzielne zatwierdzenia. Korzystaj z konta administratora i
zachowuj oryginalne identyfikatory skrzynek odbiorczych, skróty manifestów oraz
recenzje dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Odczytuje ona rekord kontrolera bez kontaktowania się z węzłem. |
| Przyjęcie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogu oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` zwraca skrót. `install` oraz `inspect` wymagają tego skrótu i oryginalnego manifestu. Instalacja pozostawia wybór środowiska uruchomieniowego bez zmian. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka odbiorcza i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z `review`. Użyj go dla `operator` lub `plan` oraz późniejszych wywołań `inbox-status` lub `inspect`. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **plan**, jej manifestu, recenzji odbiorcy oraz rewizji natywnego wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczby aplikacji i kontenerów. |
| Obserwacja bezpośredniego przełączenia | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Sprawdź zachowane podglądy środowiska uruchomieniowego lub wznów obserwację po utracie połączenia SSH/kontrolera bez zatrzymywania obciążeń i bez ponownego wywoływania `apply`. |

To są nazwy poleceń. Użyj `--help` przypiętego CLI, aby sprawdzić wymagane
argumenty wejściowe. Tylko `apply` przejścia może zainicjować przejrzane
przełączenie. Zarówno `apply`, jak i `recover` wymagają oryginalnego skrótu
przygotowania w `--review`, oprócz skrótu odbiorcy w `--recipient-review`.

W przypadku bezobsługowej, bezpośredniej podmiany na zimno A→C wszystkich trzech
ról w systemie Linux z systemd (w tym systemd 249, z użyciem dosłownych
argumentów `systemd-run`), użyj `xec update deploy <policy>` lub
`xec update host-auto <policy>`, gdy kandydat C ogłasza
`directPairRestartProtocol: 1` (zakwalifikowany na Node `22.23.4` lub `24.10.0`
z dwoma kolejnymi potwierdzeniami natywnej kompilacji `[A, C]`, przećwiczony
pod kątem automatycznego wycofania po 3 niepomyślnych sprawdzeniach w czasie co
najmniej 30s). Użyj `xec host-client`, aby wygenerować program uruchamiający z
uprawnieniami `0700`, który zrzuca uprawnienia root przez `runuser` dla
wybranego CLI konta usługi.

**W razie utraty odpowiedzi** zachowaj tę samą skrzynkę odbiorczą. W przypadku
instalacji odbiornika użyj `receiver inspect`. W przypadku pasywnego
dostarczania porównaj `delivery inbox-status` z `delivery inspect`. W przypadku
przejścia sprawdź `system-transition status` / `observe` oraz oryginalne
potwierdzenia instancji i operatora przed rozważeniem odzyskiwania. Wysłanie
kolejnego żądania apply może przerwać przełączenie, które jest już w toku.

### Gdzie host przejmuje kontrolę {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` weryfikuje zarejestrowany
punkt końcowy, konto oraz fizyczną instancję przed odebraniem plików.
`omnitron service system-preview` odczytuje oba zachowane podglądy środowiska
uruchomieniowego w ramach konta usługi, a `omnitron service system-transition`
(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`) nadzoruje
przejrzane przejście pary systemd. Uzgadnianie po stronie hosta pozwala zbadać
przerwaną operację. Rozruch do przodu po zewnętrznej podmianie wymaga osobnego
skrótu `review-forward`. `omnitron service system-transition-worker` to ukryty
proces roboczy uruchamiany przez mechanizm przejścia. Nie należy go wywoływać
ręcznie.

Zobacz [przewodnik aktualizacji hostów 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
[przewodnik wdrażania](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md)
oraz [przewodnik pojemności klastra](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md),
aby poznać dane kwalifikacyjne, warunki dopuszczenia, polityki pojemności replik
oraz procedury odzyskiwania.

### Pojemność klastra i kroczące dopuszczanie {#cluster-capacity-and-rolling-admission}

Zadeklaruj opcjonalne pole `capacity` (`StackCapacity`) dla stosu w pliku
`omnitron.config.ts`, aby obliczać wymaganą liczbę replik
(`serving + reserveNodes` na podstawie szczytowej liczby połączeń, szczytowej
liczby żądań na sekundę i zapasu mocy) oraz opcjonalny minimalny koszt hosta.
Kroczące wdrożenia klastrowe zatrzymują się automatycznie, jeśli pozostaje mniej
niż `required - 1` innych gotowych hostów (z obserwacjami nie starszymi niż
`<= 30s`), nadają priorytet właścicielowi migracji, a następnie potwierdzonym
pustym lub zatrzymanym slotom, oraz przypinają przydział bazy danych Redis dla
całego stosu przed wyborem na poziomie węzła. Sprawdzaj i przygotowuj zmiany za
pomocą `omnitron topology capacity <project> <stack> [--draft]`.

## Wzorce wieloregionowe {#multi-region-patterns}

Użyj osobnego identyfikatora klastra oraz bazy danych autorytetu dla każdego
niezależnego regionu. Pojedyncza płaszczyzna sterowania obejmująca wiele
regionów wymaga, aby każdy uczestnik mógł połączyć się z tym samym
zapisywalnym węzłem głównym w ramach swojego budżetu czasowego dzierżawy.
Niezależnie administrowane węzły mogą korzystać z inwentarza floty i replikacji
bez dołączania do klastra.

## Utrata łączności i przełączenie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczną władzę, gdy odnowienie nie powiedzie się
lub minie lokalny termin ważności. Worker, który nie może odczytać
autorytatywnego węzła głównego, odmawia wykonania nowego efektu zatrzymania.
Odczytywalna replika zapasowa nie może autoryzować zatrzymania. Po odzyskaniu
bazy danych porównaj przywróconą historię dzierżaw z epokami zaakceptowanymi
przez odbiorców. Starsza epoka lub sprzeczna inkarnacja w tej samej epoce wymaga
uzgodnienia. Zachowaj dotychczasowych właścicieli aplikacji i sprawdź
potwierdzenia węzłów przed ponowieniem częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdzenie stanu klastra | `omnitron cluster status` |
| Zwolnienie bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Rejestracja węzła | `omnitron node add --name N --host H ...` |
| Sprawdzenie wszystkich węzłów | `omnitron node check` |
| Lista członków floty i blokad | `omnitron fleet list` |
| Nałożenie blokady przydziału (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Wznowienie opróżnionego członka | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Zwolnienie niedostępnego opróżnionego członka (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Łączność dla konkretnego węzła | `omnitron node check <id>` |
| Test dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgodnienie metryk workera | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszego efektu.**
  Wymagaj aktualnej epoki w transakcji bazodanowej lub u zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.**
  Wszyscy kandydaci muszą korzystać z jednego zapisywalnego autorytetu, którego
  odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania równorzędnego z dzierżawami PostgreSQL.**
  Przeprowadź wszystkich włączonych uczestników przez przejrzany plan przed
  dopuszczeniem skoordynowanej pracy.
- **Usuwanie wygasłych wierszy dzierżawy.** Resetuje to epoki izolacji;
  zwalniaj własność bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokady.** Skonfiguruj skończone
  limity czasu pozyskiwania połączeń z puli; operacje dzierżawy już ograniczają
  zapytania SQL oraz czas oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskim opóźnieniu.** Jest to
  replikacja wsadowa o nominalnym interwale pobierania przez węzeł główny
  wynoszącym 15 s. Do koordynacji między demonami w czasie rzeczywistym używaj
  bezpośredniego RPC do odpowiedniej usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle podrzędnym z oczekiwaniem, że
  zmiany zostaną rozpropagowane.** Węzły podrzędne zależą od konfiguracji węzła
  głównego. Zmiany zostają nadpisane przy kolejnej synchronizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — gdzie pasuje
  podsystem klastra
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
