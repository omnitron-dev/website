---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster + flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu i operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Klaster + flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, koordynacją zajmują się dwa podsystemy: **klaster** (wybór lidera, spójność płaszczyzny sterowania) oraz **flota** (inwentarz węzłów, zapytania międzywęzłowe).

Ta strona opisuje oba podsystemy. Operatorzy środowisk jednowęzłowych mogą ją pominąć — żaden z tych mechanizmów nie działa bez ustawienia `cluster.enabled: true` ani bez zarejestrowanych węzłów floty.

Zweryfikowano względem `apps/omnitron/src/cluster/` oraz `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do ról właściciela (owner) i strażnika (guardian), topologii węzłów oraz terminologii Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | ID usługi |
| ----- | ------- | ---------- |
| Klaster | Lider / follower wśród niewielkiego zestawu demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe na flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Replikacja wsadowa między demonami | `OmnitronSync` |

Demon w roli `role: master` pełni funkcję płaszczyzny sterowania. Demon w roli `role: slave` działa autonomicznie i synchronizuje dane z powrotem do węzła master przez `OmnitronSync`. Opcjonalna koordynacja klastra obserwuje bieżącego posiadacza dzierżawy w bazie danych przez `OmnitronCluster`; nie przenosi ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Czego użyć |
| ----- | --- |
| Pojedyncza maszyna, brak potrzeby HA | Żadnego — domyślne `role: master`, bez klastra |
| Wiele maszyn, bez koncepcji lidera (każdy demon niezależny) | Flota — zarejestruj węzły i wysyłaj do nich zapytania |
| Wiele kontrolerów wymagających wspólnej obserwacji autorytetu | Opcjonalna koordynacja dzierżawą w PostgreSQL; efekty zewnętrzne nadal wymagają fencingu po stronie odbiorcy |
| Wiele regionów z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym masterem | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z autorytetem w PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy `@omnitron-dev/titan-database/coordination`. Wiersz w tabeli `titan_database_leases` przechowuje tożsamość kontrolera, świeżą inkarnację dla każdego cyklu życia procesu, trwałą epokę zapisaną dziesiętnie oraz czas wygaśnięcia mierzony przez PostgreSQL. Migracja `016_cluster_lease` tworzy tę tabelę za pośrednictwem fasady migracji Omnitron. Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to dawną implementację wyboru między równorzędnymi węzłami (peer election). `requestVote` oraz `leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie może ogłosić się liderem, zmienić kadencji (term) ani zablokować wyborów. Wszystkie pozostałe metody RPC klastra wymagają uwierzytelnionego autorytetu.

Pozyskiwanie i odnawianie dzierżawy są zatwierdzane synchronicznie. Kandydaci serializują dostęp przez ten sam wiersz bazy danych; zwolnienie dzierżawy zachowuje epokę zamiast jej usuwania. Nowy właściciel otrzymuje wyższą epokę. Wygasłe nadanie nie może zostać odnowione, a poprzedni właściciel nie może zwolnić dzierżawy swojego następcy. Ciągi dziesiętne zachowują epoki przekraczające bezpieczny zakres liczb całkowitych JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html), [blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz [zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html). Wszyscy kandydaci muszą korzystać z tej samej zapisywalnej bazy danych. Jej polityka odzyskiwania i przełączania awaryjnego (failover) musi zachowywać zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie niezależne kworum Raft ani replikowany dziennik poleceń Omnitron.

### Autorytet i fencing efektów {#authority-and-effect-fencing}

Worker dopuszcza zarządzane zatrzymanie stosu dopiero po zweryfikowaniu podpisu Ed25519 kontrolera oraz odczytaniu bieżącej dzierżawy z zapisywalnej głównej instancji PostgreSQL. Podpisany plan wiąże zarejestrowany klaster i węzeł, źródłowy projekt i stos, rewizję właściciela, generacje aplikacji, niezmienne identyfikatory kontenerów oraz czas wygaśnięcia. Worker zapisuje najwyższą zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza autorytet pomiędzy zatrzymywaniem aplikacji, wycofywaniem infrastruktury oraz usuwaniem kontenerów. Utrata dzierżawy może pozostawić częściowe zatrzymanie. Sprawdź wynik dla każdego węzła i uzyskaj świeży plan od bieżącego lidera przed kontynuowaniem. Praca przyjęta przed przekazaniem przywództwa może się zakończyć. Nieosiągalny węzeł pozostaje niepotwierdzony.

Użyj `PostgresLeaseStore.withLease` dla efektów wykonywanych w tej samej transakcji PostgreSQL. Protokół odbiorcy obsługuje `stack.stop` oraz `stack.resume-installed`. Odzyskiwanie wiąże ostatnie zatrzymanie węzła, generacje aplikacji, zachowane wydanie, konfigurację uruchamiania i rozmieszczenie z nową podpisaną operacją. Każdy węzeł sprawdza aktywną dzierżawę przed otwarciem swojego właściciela oraz przed wysłaniem każdego uruchomienia. Uruchomienie już przyjęte może zakończyć się mimo przekazania przywództwa. Późniejsze uruchomienia wymagają bieżącego autorytetu. Plan odzyskiwania ma pięciominutowe okno przyjęcia. Nowe wdrożenia i udostępnianie infrastruktury wymagają oddzielnych adapterów odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications). Stanowe przełączanie awaryjne wymaga dodatkowo fencingu wymuszanego przez usługę danych. Zobacz [bramki dostarczenia](./release-readiness.md).

Kontroler wyznacza lokalną świeżość dzierżawy, licząc **od momentu sprzed** wysłania żądania do bazy danych, przy użyciu zegara monotonicznego oraz zabezpieczenia opartego na czasie zegara ściennego (wall-clock) na wypadek uśpienia hosta (oraz sprawdzając `NodeLease.authorizeRenewal` przed przedłużeniem dzierżawy). Opóźniona odpowiedź nie może rozpocząć nowego pełnego okresu ważności. Awaria bazy danych, utrata odnowienia lub wygasłe potwierdzenie sprawiają, że kontroler staje się węzłem follower. Oczekujące żądania nie mogą go przywrócić do roli lidera po wyłączeniu lub po ustąpieniu zainicjowanym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` na współdzielonej bazie danych autorytetu. Skonfiguruj środowisko usługi demona zmienną `OMNITRON_CLUSTER_DATABASE_URL`. Nadaj kontrolerom uprawnienia `SELECT`, `INSERT` i `UPDATE` do tabeli `titan_database_leases`. Workery wymagają wyłącznie `SELECT`. Połączenia zdalne wymagają `sslmode=verify-full`. Stosuj politykę przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy dzierżawy.

Ustaw następujące pola w prywatnym pliku `$OMNITRON_HOME/config.json` danej instancji. Użyj tego samego identyfikatora klastra u wszystkich uczestników oraz unikalnego, stabilnego identyfikatora odbiorcy dla każdej instalacji. Przypnij odpowiadający `nodeId` każdego celu w topologii jego stosu. Adres węzła może zmieniać się niezależnie od tożsamości, która przyjęła przydział.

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

Oba pola czasowe są opcjonalne. Każda dzierżawa musi obejmować co najmniej trzy interwały sygnału heartbeat. Kontrolery potrzebują również lokalnej tożsamości floty do udziału w wyborach. Trwała rejestracja workera odrzuca brakującą konfigurację lub inną tożsamość przy restarcie. Zwykłe floty z pojedynczym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Autoryzacja | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna stanu autorytetu, epoka, obserwowany lider i świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie bieżącej epoki i odczekanie jednego interwału dzierżawy przed ponownym startem w wyborach |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler posiada obecnie potwierdzone, świeże nadanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz listę operacji odbiorcy obsługiwanych przez ten backend w `fencedOperations`. W automatyzacji użyj polecenia `omnitron --json cluster status`. Pole `participant` rozróżnia kontroler, zarejestrowanego workera oraz samodzielnego demona. Workery raportują swoją zarejestrowaną tożsamość. Starszy węzeł równorzędny (legacy peer) bez usługi diagnostycznej zwraca nieznany typ uczestnictwa i niezerowy kod wyjścia CLI. Kontrola wstępna przed odzyskiwaniem (recovery preflight) oddzielnie sprawdza możliwości właściciela procesu oraz zachowane dowody. `term` jest dziesiętnym ciągiem znaków reprezentującym epokę albo `null`, gdy nie zaobserwowano żadnego autorytetu. Wygasła obserwacja nie zawiera `leaderId`. Dawne pole `votedFor` zostało usunięte. CLI raportuje ten sam stan autorytetu i te same przyczyny, które są zwracane do diagnostyki węzła w Console.

Jeśli nie uda się potwierdzić zwolnienia dzierżawy, operacja step-down zgłasza błąd; lokalny kontroler pozostaje zdegradowany, a dzierżawa w bazie danych wygasa w zwykły sposób. Nigdy nie twierdzi on, że inny kontroler przejął już władzę. Wyłączenie procesu unieważnia również oczekujące wyniki pozyskania lub odnowienia przed zwolnieniem autorytetu.

### Granica aktualizacji {#upgrade-boundary}

Przed zastąpieniem backendu przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt do wycofania zmian (rollback). Istniejące procesy master/slave nie wymagają włączania koordynacji klastra. Nie mieszaj kontrolerów używających dawnego wyboru równorzędnego z kontrolerami opartymi na dzierżawie w jednej włączonej płaszczyźnie sterowania: wyłącz stary mechanizm wyborów na wszystkich uczestnikach przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana nie przenosi działających obciążeń ani nie dowodzi bezpieczeństwa stanowego przełączania awaryjnego.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy mechanizm śledzenia skrótów konfiguracji (configuration hash tracker), gdy uruchamianie klastra zakończy się powodzeniem na kontrolerze. Mechanizm udostępnia funkcje pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja plików ekosystemu między kontrolerami nie jest podłączona do procesu uruchamiania demona. Udostępniaj zweryfikowane deklaracje niezależnie na każdym kontrolerze.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Odrębna od klastrów. Flota to dowolny zbiór zarejestrowanych węzłów; nie wymagają one wyboru lidera.

| Metoda | Autoryzacja | Efekt |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Pojedynczy węzeł po identyfikatorze |
| `getSummary()` | viewer | Zagregowany stan zdrowia, liczniki |
| `registerNode(registration)` | operator | Dodaj węzeł do floty |
| `removeNode({nodeId})` | operator | Usuń |
| `setRole({nodeId, role})` | operator | Awansuj / degraduj |
| `drainNode({nodeId})` | operator | Nałóż blokadę przydzielania dla punktu końcowego (`{ success, drainRevision }`); działające procesy pozostają uruchomione |
| `resumeNode({nodeId, drainRevision})` | operator | Zdejmij blokadę przydzielania, gdy sygnał heartbeat węzła jest świeży (`<= 30s`) i zgadza się `drainRevision` |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Zdejmij blokadę przydzielania na węźle offline i oznacz go jako offline |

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

`FleetSummary` raportuje również `drainingNodes` obok liczników węzłów online i offline. Operacja draining nakłada blokadę przyjmowania na dokładnie ten punkt końcowy (`host` bez uwzględniania wielkości liter + `port`), dzięki czemu nowe rozmieszczenia go pomijają, podczas gdy działające obciążenia pozostają aktywne aż do jawnej migracji lub zatrzymania.

### Żywotność floty {#fleet-liveness}

Harmonogram węzła master aktualizuje własny zarejestrowany wiersz ze skonfigurowanym interwałem kontroli zdrowia. Zdalny stan zdrowia i łączność pochodzą z kontroli wykonywanych na zarejestrowanych węzłach oraz z uwierzytelnionych obserwacji w sieci mesh. Wywołujący nie może zaktualizować żywotności dowolnego węzła, podając jego ID.

Próg wykrywania niedostępności (offline) we flocie wynika z wartości `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje aktywny rejestr; `OmnitronNodes` przechowuje **zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH, historię kontroli zdrowia). Zakresy te częściowo się pokrywają, ale służą różnym celom.

Główne kategorie metod:

- **Inwentarz**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Łączność**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Historia**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Konfiguracja kontroli**: `getCheckConfig`, `setCheckConfig` (limity czasu ping/SSH/omnitron).
- **Wdrożenie i rejestracja na Linuksie (admin)**: `inspectUserEnrollment`, `completeSystemReceiver`, `sealSystemPreparation` wraz z operacjami dostarczania, podglądu, przejścia i par użytkowników (łącznie 56 metod publicznych).

### Paski dostępności {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca historyczny stan zdrowia pogrupowany w przedziały czasowe. Aplikacja webowa używa tego do wyświetlania zielonych, żółtych i czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako wartość procentową w zakresie `0.0–1.0`. (Worker monitorowania zdrowia demona utrzymuje dłuższe okno retencji — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — jednak wartości te regulują przechowywanie wyników kontroli, a nie domyślne okno czasowe tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji typu master-slave. Węzły podrzędne lokalnie zbierają
metryki, logi, ślady (traces) oraz zdarzenia alertów. Węzeł główny pobiera partie danych przez
uwierzytelnione połączenie Netron co 15 sekund, przyjmuje je, a następnie potwierdza
zaakceptowane, zduplikowane lub jawnie odrzucone identyfikatory. Nieudane wpisy pozostają jako oczekujące.

| Metoda | Działanie |
| ------ | ------ |
| `drainBuffer({limit?})` | Po stronie węzła podrzędnego: pobierz oczekujące dane bez czekania na okresową synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwolnij identyfikatory i zapisz ich wynik: zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzony rozmiar kolejki w bajtach i jej wiek, trwała historia potwierdzeń, ciągły postęp oraz odnotowane straty |

W przypadku zachowanej historii użyj metod `readUnverifiedMetrics` oraz `acknowledgeReconciliation`
za pośrednictwem [uzgadniania przez kontroler](#reconcile-historical-metric-receipts).
Metody przeznaczone wyłącznie dla komunikacji maszynowej `issueAlertDrill` oraz `inspectAlertDrill` obsługują
stronę węzła roboczego w ramach [próby dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

Dla zarejestrowanych węzłów kontroler zawsze otwiera tunel SSH za pomocą Xec do demona i przekazuje swój token typu bearer wyłącznie do numerycznego adresu nasłuchującego loopback. Sam osiągalny publiczny port TCP pozwala jedynie na sondę żywotności (liveness probe). Wbudowany moduł nawiązywania połączeń mesh (mesh dialer) wystawia dla każdego węzła pięciominutowe poświadczenie `service_role`. Odnawia je na tym samym połączeniu równorzędnym (peer) Netron na 30 sekund przed wygaśnięciem, łącząc współbieżne wywołania i odczyty sygnału heartbeat. Tunel SSH oraz trwające operacje pozostają aktywne. Węzeł niezależnie weryfikuje podpisaną tożsamość i czas jej wygaśnięcia przy każdym wywołaniu.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie uniemożliwia wysłanie oczekującej operacji i powoduje ponowne połączenie ze świeżym poświadczeniem; nie ponawia jednak mutacji aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, natomiast przekroczenie limitu czasu transportu nie traktuje sekretu jako nieprawidłowego. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError`, bez samej zawartości poświadczeń. CLI i Console odróżniają wygasłą tożsamość od sprawnego, uwierzytelnionego połączenia.

Podczas wprowadzania wygasania tokenów dla każdego wywołania aktualizuj węzeł główny przed węzłami podrzędnymi: starsze węzły główne nie potrafią odnowić tożsamości dopuszczonego połączenia równorzędnego (peer). Niestandardowy moduł nawiązywania połączeń może dostarczyć pola `refreshCredential` oraz `expiresAt`; nieodnawialne poświadczenia wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może sprawdzić żywotność, ale nie może wykonywać replikacji.

Uwierzytelnianie w sieci mesh wymaga, aby zdalny demon potwierdził podmiot `service_role` ze skończonym czasem wygaśnięcia. Ping potwierdza jedynie osiągalność. Odczyt wersji wydania na potrzeby dopuszczenia (admission), odpytywanie kolejki wychodzącej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego połączenia równorzędnego (peer). Jeśli wiele zarejestrowanych identyfikatorów węzłów wskazuje ten sam adres demona, adres ten pozostaje niedostępny do sterowania do czasu jednoznacznego uporządkowania rejestracji.

Wdrożenia stosów korzystają z tego samego wpisanego w katalogu hosta, portu i opcjonalnego identyfikatora węzła demona co sieć mesh. Błąd rejestru lub magazynu zaufania (trust store) zatrzymuje wdrożenie przed wysłaniem operacji przez SSH.

Podczas początkowej konfiguracji SSH (bootstrap) porównaj zaobserwowany odcisk palca hosta z niezależnie zaufaną kopią przed jego zatwierdzeniem. Automatyzacja używa zarejestrowanego przypiętego klucza (pin) dla dokładnie określonego hosta, portu SSH i użytkownika. Bez takiego przypięcia Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` na koncie kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim otrzyma poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Zaprojektowano z myślą o replikacji zapewniającej **spójność ostateczną** (eventual consistency):
- Węzły podrzędne buforują włączone kategorie danych w lokalnym SQLite WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może usunąć (evict) najstarsze niedostarczone wpisy; takie straty są rejestrowane.
- Pobieranie przez węzeł główny jest wznawiane po uwierzytelnionym ponownym połączeniu; nieudane wpisy pozostają w buforze.
- Ponawianie połączeń wykorzystuje wykładnicze wycofywanie (exponential backoff); procesy aplikacji działają niezależnie.
- Idempotentne partie — bezpieczne do ponawiania.
- Rozwiązywanie konfliktów: dla konfiguracji wygrywa znacznik czasu węzła głównego; dane z węzłów podrzędnych
  są wyłącznie dopisywane (append-only).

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

Jeśli węzeł główny jest niedostępny, aplikacje na węzłach podrzędnych działają niezależnie. Replikacja
przechowuje dane do wysokości skonfigurowanego limitu bufora. Po powrocie węzła głównego oczekujące
dane są opróżniane w kolejnych cyklach synchronizacji; status zachowuje również dowody ewentualnych strat.

### Osobny odczyt stanu połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz widok szczegółów węzła w Console stosują tę samą interpretację
poprzez bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/sync-reading`:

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

Połączony kanał RPC potwierdza osiągalność, a nie działanie replikacji. Zanim węzeł główny zaraportuje postęp,
wymagany jest świeży status. Pusta kolejka jest opróżniona (drained); niedawne potwierdzenie
przy krótkim wieku kolejki oznacza nadążanie (keeping up). Stare oczekujące dane oznaczają nadrabianie zaległości (catching up),
a kolejka bez niedawnego potwierdzenia oznacza opóźnienie (behind). Czasy trwania są mierzone
na węźle źródłowym, dzięki czemu rozjazd zegarów hostów nie generuje fałszywego opóźnienia.

Nowe węzły raportują dokładną liczbę bajtów ładunku UTF-8. Pole `bufferSize` obejmuje oczekujące ładunki;
pole `retainedBufferSize` uwzględnia dodatkowo zwolnione wpisy oczekujące na retencję. Żadne z nich
nie odpowiada rozmiarowi plików bazy SQLite, jej indeksów ani dziennika WAL na systemie plików. Singleton utrzymywany przez
wyzwalacze transakcyjne w połączeniu z wyszukiwaniami indeksowymi dostarcza status bez skanowania
całej kolejki przy każdym odpytaniu. Starsze schematy korzystają z mierzonego mechanizmu zapasowego.

Opcjonalny obiekt `evidence` przetrwa podmianę demona oraz zwykłą retencję:

| Pole | Znaczenie |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zarejestrowanej historii; dla wcześniejszych danych nie przyjmuje się żadnych gwarancji |
| `producedThrough` | Najwyższa lokalna sekwencja wygenerowana w tym buforze |
| `releasedThrough` | Ciągła sekwencja, która nie jest już oczekująca; może zawierać odrzucenia lub usunięcia z powodu limitu |
| `committedThrough` | Ciągłe, trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone pierwotnym zatwierdzeniem w bazie danych lub późniejszym uzgodnieniem powiązanym z ładunkiem |
| `discardedRows` | Wpisy trwale odrzucone, zwolnione po zapisaniu odmowy |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu zapisu ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Trwale zapisane znaczniki czasu dla potwierdzonych zatwierdzeń oraz znanych strat |
| `reconciliation` | Późniejsze pola `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` dotyczy wyłącznie tej zarejestrowanej epoki od `firstTrackedId`.
Starsze buforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiornik pochodzi sprzed wprowadzenia
ewidencji potwierdzeń. Brak tej wartości nie dowodzi ani trwałości, ani utraty;
wiersze te znajdują się poza granicą tego uzgadniania i nie są po cichu certyfikowane.

Te pola sekwencji są ciągami znaków, co zachowuje precyzję liczb całkowitych. Granica
ustawiona przed pierwszym śledzonym wpisem oznacza, że nie potwierdzono jeszcze żadnego ciągłego odbioru.
Liczniki odnoszą się do wskazanej epoki śledzenia. Straty pozostają widoczne nawet wtedy, gdy
kolejka stanie się pusta; restart ani cykl retencji nie mogą ich usunąć.

Węzeł główny zapisuje wynik każdego potwierdzenia w tej samej transakcji co jego dane.
Utracona odpowiedź oraz powtórzona partia zachowują ten wynik: wcześniejsze odrzucenie nigdy nie
staje się zatwierdzonym duplikatem. Jeśli zapisanie odrzucenia się nie powiedzie, źródło pozostawia
ten wpis jako oczekujący. Począwszy od migracji `015_persistent_metrics`, metryki są
zapisywane przez adapter PostgreSQL platformy Titan w tej samej transakcji. Pomyślne
potwierdzenia dowodzą więc zatwierdzenia zarówno samego ładunku, jak i wpisu w rejestrze (ledger).
Pierwotny znacznik czasu pomiaru oraz uwierzytelniony węzeł źródłowy są zachowywane.

Na zaktualizowanych demonach podrzędnych adapter SQLite platformy Titan zapisuje historię wykresów oraz
kolejkę wychodzącą (outbox) replikacji w jednej transakcji. Niepowodzenie zapisu do kolejki wychodzącej wycofuje obie operacje;
ponowienia z tymi samymi identyfikatorami próbek nie kolejkują duplikatów. Zastępuje to
znacznik odpytywania (watermark), który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa
niedostarczonych wpisów z kolejki wychodzącej.

Historyczne wpisy `unverifiedRows` nie są automatycznie promowane podczas aktualizacji. Starszy
docelowy magazyn w pamięci mógł otrzymać wartości bez trwałego zapisania ich oryginalnych
próbek. Starsze węzły mogą od razu otrzymywać nowe trwałe potwierdzenia, ale wymagają
własnej aktualizacji backendu, aby uzyskać atomową lokalną kolejkę wychodzącą (outbox). Limity bufora oraz liczniki znanych strat
nadal obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj polecenia `omnitron --json node reconcile <node>`, aby sprawdzić zachowane, zwolnione wpisy
metryk. Dodaj flagę `--restore`, jeśli celem jest naprawa zidentyfikowanej historii.
Strony wyników są ograniczone liczbą wpisów oraz bajtów, utrwalają epokę i granicę źródła oraz zwracają
kursor typu keyset. Normalne zbieranie danych i replikacja trwają niezależnie.

Próbka pasuje wyłącznie wtedy, gdy zgadzają się jej nazwa metryki, aplikacja, węzeł źródłowy, etykiety,
pierwotny znacznik czasu oraz wartość. Przepróbkowane wykresy nie są dokładnymi próbkami źródłowymi.
Ponowne użycie tożsamości z inną treścią kończy transakcję błędem. Brakująca historia
jest odtwarzana przy użyciu tej samej stabilnej tożsamości próbki oraz adaptera PostgreSQL platformy Titan co podczas
normalnego przyjmowania danych. Odtworzenie starego punktu nie nadpisuje najnowszej wartości wskaźnika (gauge).

Dziennik `sync_reconciliations` na węźle głównym zapisuje nowy dowód o statusie `present` lub `restored`,
skrót ładunku (hash), tożsamość próbki, epokę źródła, pierwotny wynik w rejestrze (ledger),
identyfikator potwierdzenia oraz czas weryfikacji. Odtworzone próbki, dowody i liczniki podsumowujące
są zatwierdzane razem. Pierwotny zapis `sync_ingested` zostaje zachowany: dzisiejsza naprawa
nie dowodzi, że starszy odbiornik trwale zapisał dane podczas pierwotnego dostarczenia.

Po stronie źródła dowód musi odpowiadać wciąż zachowanemu, niezmiennemu ładunkowi oraz epoce.
Jego dziennik, zmniejszenie wartości `unverifiedRows` i zwiększenie wartości `committedRows`
są zatwierdzane w jednej transakcji SQLite WAL/FULL. Potwierdzenie rezerwuje blokadę zapisu
SQLite przed odczytaniem migawki źródła, dzięki czemu współbieżne bieżące przyjmowanie danych
nie może unieważnić odroczonego podniesienia transakcji z odczytu do zapisu. Pierwotne pola `syncOutcome` oraz `syncedAt`
pozostają niezmienione. Powtórzone strony i utracone odpowiedzi nie mogą zliczyć ani odtworzyć wpisu
dwukrotnie. Po wystąpieniu błędu ponów próbę z tym samym kursorem; nie jest potrzebny reset kolejki ani przywracanie bazy danych.
Inne kategorie, wyczyszczone ładunki, odrzucone wpisy, kolidująca zawartość
oraz inna epoka nie mogą zostać certyfikowane za pomocą tej ścieżki odzyskiwania metryk.

Opcjonalny dziennik ma własną, chronioną sumami kontrolnymi historię migracji `sync_reconciliation_migrations`,
wykorzystującą publiczny mechanizm uruchamiania migracji Omnitron za pośrednictwem Titan/Kysera. Dodaje on
dwie tabele i pozostawia główny rejestr bez zmian. Zrecenzowany proces roboczy (worker) zbudowany z
tego samego kodu może uzgodnić starszy węzeł równolegle z jego działającym demonem, bez
zmiany własności aplikacji ani jednostek usług. Przypnij i zweryfikuj proces roboczy, użyj
istniejących zależności natywnych węzła i najpierw przetestuj ponowne otwarcie jego bazy danych w
starszym środowisku uruchomieniowym. Standardowe CLI używa RPC i nigdy nie instaluje procesu roboczego niejawnie.

Odtwarzanie uwzględnia ustawienie `monitoring.metrics.historyMaxAge`; już zatwierdzone dane usunięte
w wyniku retencji nie są po cichu przywracane. Dowód rejestruje wcześniejsze zatwierdzenie, a nie
bezterminowe przechowywanie ładunku ani dostępność repliki czy kopii zapasowej. Dzienniki dowodów przechowują
skróty i tożsamości niezależnie od retencji wykresów i kolejki, bez pełnych
ładunków. Dopóki istnieje jakakolwiek nierozwiązana luka historyczna lub odnotowana strata,
ciągła granica pozostaje zachowawcza i może utrzymać się na poprzedniej pozycji. Przesuwa się
poza ten obszar niepewności dopiero wtedy, gdy wszystkie luki zostaną rozliczone i nie pozostanie żadna znana strata.
CLI i Console odróżniają liczby zweryfikowanych/odtworzonych wpisów od nierozwiązanej
historii; nieczytelny dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia przed potwierdzeniami dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają pierwotnego trwałego dowodu dostarczenia. Zwykłe polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny audyt zachowanej historii pozwala ustalić, co obecnie istnieje, bez przepisywania pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj poniższą kolejność:

1. Zachowaj spójne migawki SQLite na węzłach źródłowych, zanim retencja kolejki usunie kolejne dane dowodowe. Zinwentaryzuj starsze migawki oraz kopie zapasowe PostgreSQL; wyklucz bazy walidacyjne i syntetyczne rekordy testów dymnych (smoke test).
2. Zweryfikuj nakładające się tożsamości źródeł względem ich pełnej zawartości. Połącz powtarzające się migawki według pierwotnego numeru sekwencji bufora lub identyfikatora UUID logu. Zapisz skróty plików źródłowych, dokładne przedziały czasowe, liczby wierszy oraz ewentualne brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem miejsca docelowego. Metryka musi zgadzać się pod względem pierwotnej nazwy, wartości, znacznika czasu oraz znormalizowanych etykiet. Ponownie próbkowany wskaźnik (gauge) nie jest pierwotnym pomiarem. Stare logi SQLite zachowywały precyzję milisekundową zamiast przesyłanej sekwencji mikrosekundowej: porównuj je z zachowaną precyzją, uwzględniając wszystkie pola strukturalne oraz liczbę identycznych rekordów.
4. Przywróć wyłącznie brakujące, kwalifikujące się rekordy. `reconcileHistoryPage` korzysta z adaptera transakcji PostgreSQL dostarczanego przez Titan; ładunki danych, dowody stron i liczniki postępu zatwierdzane są razem przy trwałych ustawieniach PostgreSQL. W zweryfikowanym workerze konserwacyjnym jawnie określ uwierzytelniony transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron. Demon nigdy nie instaluje ani nie uruchamia takiego workera niejawnie.
5. Po odzyskaniu danych powtórz porównanie zawartości w trybie tylko do odczytu. Zachowaj migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy lub ograniczenia precyzji.

Surowe pliki mogą dostarczyć dodatkowe zdarzenia nieobecne w migawkach baz danych. Zachowaj oryginalne pliki na ich hoście, w tym ustalony zakres bajtów dla plików aktywnych. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu i jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość strukturalną, jak i czas oraz komunikat istniejącego zdarzenia: niezgodność metadanych jest jawnym przypadkiem nierozwiązanym, a nie zgodą na dodanie duplikatu ani nadpisanie starego wiersza. Wiersze bez daty oraz niekompletne rekordy wielowierszowe pozostaw w archiwum; liczba linii fizycznych nie jest liczbą utraconych zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie za pomocą dodatkowych dowodów tożsamości. Na przykład dwa sąsiednie rekordy cyklu życia mogą wskazywać różne wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne wiersze, ich skróty oraz wszystkie zapisane pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama różnica w wartości metadanych nie rozstrzyga, czy zdarzenia brakuje, czy to samo zdarzenie zostało przekształcone.

Zapisz zweryfikowane odzyskiwanie jako nowy obiekt `HistoryManifest` z polem `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z funkcji `historyGapDigest`), `evidenceDigest` oraz zwięzłym polem `explanation`. Odwołanie musi pasować do już zweryfikowanego źródła na tym samym węźle i w tej samej kategorii, o znanej dodatniej liczbie braków równej oczekiwanej liczbie wierszy nowego źródła. Pierwotny manifest i dowody stron pozostają bez zmian. Nieznane liczby, zmienione odciski (fingerprinty), konkurencyjne operacje odzyskiwania ani wygasłe rekordy nie mogą zamknąć luki. Dopiero końcowa transakcja zawierająca każdy oczekiwany wiersz i poprawny łańcuch skrótów ujawnia osobny dowód odzyskania. Są to zweryfikowane operacje konserwacyjne, a nie nowe wywołanie RPC przyjmujące dowolne flagi rozstrzygające.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp; tabela `sync_history_pages` przechowuje uporządkowane skróty stron i wyniki zatwierdzeń. Ich osobna historia migracji chroniona sumami kontrolnymi korzysta z mechanizmu uruchamiania migracji Omnitron/Titan/Kysera. Strony tworzą łańcuch skrótów, którego końcowy skrót i łączna liczba wierszy muszą zgadzać się z manifestem źródłowym. Utracona odpowiedź pozwala ponownie wysłać tę samą stronę; zmienione dane, przerwany łańcuch lub sprzeczna tożsamość powodują niepowodzenie transakcji. Częściowy import pozostaje jawnie oznaczony jako częściowy. Normalne przyjmowanie danych, bieżące wskaźniki (gauge), liczniki źródeł i własność aplikacji pozostają nienaruszone.

Pokrycie danych sprawdzisz poleceniem `omnitron node check <node>` lub rozwijając sekcję **Historia przed potwierdzeniami · pokrycie i luki** w diagnostyce węzła w Console. Oba sposoby odczytują ten sam obiekt DTO `history`: przedziały czasowe źródła, liczbę sprawdzonych i oczekiwanych wierszy, liczbę obecnych i przywróconych rekordów, czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka wyświetla swoje wyjaśnienie, czas weryfikacji oraz osobny identyfikator źródła w polu `resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta kolejka nie może zamienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk odrzuca punkty wykraczające poza horyzont historii metryk. Brakujące logi spoza wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych archiwach źródłowych; nie są ponownie wstawiane tylko po to, aby zaraz zostały usunięte. Dowody zatwierdzeń opisują audyt w określonym momencie, a nie trwałe przechowywanie każdego ładunku danych. Kopie zapasowe baz danych mogą niezależnie potwierdzać istniejące identyfikatory UUID logów oraz ich pełną zawartość bez tworzenia drugiej kopii w tabeli produkcyjnej (live).

### Odtwarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający plik `package-lock.json` jest instalowany poleceniem `npm ci --omit=dev`; instalator odrzuca każdą zmianę w tym pliku blokady przed opublikowaniem katalogu kandydata. Starsze pakiety bez pliku blokady zachowują dotychczasową ścieżkę instalacji, ale wersje ich zależności przechodnich nie są zamrożone. Podczas przygotowywania powtarzalnego wdrożenia we flocie dołącz i zweryfikuj plik blokady.

Instalacja i aktywacja są oddzielnymi etapami. Instalacja weryfikuje skrót archiwum, instaluje pakiet w nowym katalogu równoległym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej kompletne potwierdzenie instalacji. Instalacja nie naprawia działającego wydania w miejscu. Zależności natywne muszą zostać zbudowane i przetestowane pod kątem systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node maszyny docelowej; zamrożone środowisko uruchomieniowe dla systemu macOS nie jest pakietem dla systemu Linux.

Demon, który nadal jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu w celu przeprowadzenia pełnej aktualizacji węzła. Najpierw zarejestruj dokładną inwentaryzację działających i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, albo dostarczyć odwracalny kontrakt powiązania z frameworkiem. Przed rozpoczęciem prac konserwacyjnych zweryfikuj na odizolowanych kopiach zarówno powiązanie z wersją kandydującą, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zmian zachowaj wydania aplikacji, poświadczenia i dane; nigdy nie przywracaj starej bazy danych replikacji na wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje startowe (bootstrap) wcześniej działających aplikacji za pomocą odizolowanego czytnika wersji kandydującej, obsługującego pliku wykonywalnego Node, argumentów wstępnego ładowania (preload), katalogu roboczego oraz prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie powiązana; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentaryzacji ani w potwierdzeniach odzyskiwania. Identyczne ścieżki startowe sprawdzane są raz, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami powiązań i kontroli stanu. Odczyt ma łączny limit czasu wynoszący dwie minuty. Pozwala to zweryfikować moduł ładujący względem bieżących powiązań aplikacji, ale nie zastępuje testowania powiązań wersji kandydującej na odizolowanych kopiach.

Odczyt deklaracji nie importuje wszystkich modułów workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej pełny fizyczny graf zależności npm, a także skróty pakietów i natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, nawet jeśli Node posiada moduł wbudowany o tej samej nazwie; manifest zastępujący ją modułem wbudowanym może przejść weryfikację skrótu, a jednocześnie zawieść na imporcie takim jak `process/`. Przechowuj weryfikator każdej rejestracji i migawkę zależności razem z jej artefaktami oraz odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj stan zdrowia, uwierzytelnianie RPC oraz postęp replikacji każdej wcześniej działającej aplikacji. Sam działający demon nie wystarcza do zaliczenia tego sprawdzenia. [Przepływ przekazania backendu](./backend-handoff.md) staje się dostępny dopiero po oddzielnie przygotowanym przejściu na rezydującego właściciela; zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł nadrzędny (master) i węzły niezależnie. Nowe instancje master dołączają wersjonowane potwierdzenie z polami `committedIds` i `discardedIds`; stare węzły ignorują dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia, zapisując je jako niezweryfikowane. Worker, który wyłącznie wypycha dane (push) do niestandardowego odbiornika, musi obsługiwać uwierzytelnione pobieranie (pull) przed aktualizacją swojego kontrolera. Przed przejściem do kolejnego etapu wdrożenia sprawdź aktualny status sieci mesh oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo dopisywane wpisy wykorzystują w transmisji sieciowej trwałą losową epokę bufora oraz numer sekwencji. Dzięki temu nowa lokalna baza danych nie może kolidować w rejestrze master z identyfikatorami poprzedniej bazy danych. Potwierdzenie z innej epoki jest odrzucane. Przywrócenie migawki bazy danych nie jest równoznaczne z utworzeniem nowej bazy: przywróć cały jej stan łącznie i skoordynuj ponowne odtworzenie wpisów z instancją master. Nie kopiuj tabel ani nie resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron opartego na Titan i Kysera. Zmiany schematu i historia migracji zatwierdzane są razem. Migracja ma charakter addytywny i nie posiada destrukcyjnego automatycznego wycofywania. Starsze instancje master mogą potwierdzać nowe partie z węzłów, ale ich potwierdzenia pozostają niezweryfikowane. Gdy węzeł zacznie wysyłać identyfikatory kwalifikowane epoką, obniżenie wersji jego pliku binarnego wymaga jawnego planu kompatybilności: starszy producent wróciłby do identyfikatorów numerycznych i mógłby ponownie wysłać oczekujący wpis pod innym kluczem w rejestrze. Sprawdzenia kompatybilności backendu obejmują zarówno rejestry migracji instancji master, jak i lokalnych węzłów. Migracja `014_replication_receipts` na instancji master oznacza historyczne wyniki jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie można wiarygodnie wywnioskować. Rejestr deduplikacji ma okno retencji; nie jest nieograniczonym archiwum dostarczania dokładnie raz (exactly-once).

## Dostarczenie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host Linux może otrzymać zakwalifikowanego operatora oraz plan
hosta, podczas gdy jego bieżące usługi nadal działają. Dostarczenie i aktywację
należy traktować jako oddzielne zatwierdzenia. Używaj konta administratora i
zachowuj oryginalne identyfikatory skrzynek odbiorczych, skróty manifestów oraz
przeglądy dla każdego hosta.

| Etap | Polecenie | Materiał dowodowy do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Polecenie odczytuje rekord kontrolera bez nawiązywania kontaktu z węzłem. |
| Dopuszczenie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogowy oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` zwraca skrót. Polecenia `install` i `inspect` wymagają tego skrótu oraz oryginalnego manifestu. Budżety wolumenów przed transferem i po rozpakowaniu rezerwują `runtimeReserveBytes` (1/64 pojemności, 1–8 GiB) plus miejsce na archiwum, weryfikator, źródło, kopię i zaokrąglenia na `/root` oraz `/root/.omnitron-maintenance/runtime/releases` (gdy dostępne są pełne odczyty wolumenu, odmowy spowodowane deficytem dołączają dokładne braki w bajtach dla każdej roli). Potwierdzone odmowy rezerwacji przed kopiowaniem zapisują `runtime-copy-refused` (`copy-refused.json`, audyt `refused-before-copy`); pusty slot o nieznanym wyniku zapisuje `passive-receiver-vacancy` (`replayAuthorized: false`). Użyj `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` z niezależnym zainstalowanym inspektorem, aby dokończyć nierozstrzygnięty pasywny odbiornik bez ponownego uruchamiania oryginalnej instalacji. Wycofanie przesłanego pakietu odbiornika pasywnego zapisuje trwałe potwierdzenie `upload-retired.json`, dzięki czemu kolejne etapowanie katalogowe uruchamia `verify-tree` wyłącznie na wycofanych slotach przed powrotem do zwykłego transferu z katalogu. Instalacja nie zmienia wyboru środowiska uruchomieniowego. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Oddzielna lokalna skrzynka odbiorcza i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z `review`. Użyj go dla `operator` lub `plan` oraz późniejszych poleceń `inbox-status` lub `inspect`. Etapowanie katalogowe jądra (`stageCatalogRuntime`) ponownie wykorzystuje zachowany plik `runtime.tgz` zweryfikowanego odbiornika pasywnego przez stdin bez ponownego przesyłania identycznych bajtów. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu**, jej manifestu, przeglądu odbiorcy oraz rewizji wyboru natywnego. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczby aplikacji i kontenerów. |
| Obserwacja, zapieczętowanie lub ponowna walidacja bezpośredniego przełączenia | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` waliduje zachowane podglądy środowiska uruchomieniowego i zapisany rozruch wycofywania (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` zwraca w przypadku niepowodzenia jedną ograniczoną diagnostykę `refusal-<hostReview>-<uuid>.json` bez powtarzania etapu przygotowania; `observe-external --review <sha256>` uzgadnia niezależnie zakończoną bezpośrednią instalację na nierozpoczętym planie schematu 5 przy użyciu zaakceptowanego przez hosta skrótu potwierdzenia `runtime update status --journal`; `system-seal` (lub `xec update seal-deploy`) pieczętuje niepotwierdzone bezpośrednie przygotowanie za pomocą niezależnego zweryfikowanego operatora bez uruchamiania zastąpienia; `system-revalidate` (lub `xec update revalidate-deploy`) jednorazowo odnawia zapieczętowany wybór uruchomieniowy zachowanych stosów za pomocą niezależnego operatora odnowienia z trwałymi wpisami próby/potwierdzenia/weryfikacji (`node.system-transition.revalidate.<op>`). |
| Para menedżera użytkownika Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Rejestracja tylko do odczytu (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), umieszczenie zakwalifikowanego archiwum operatora menedżera użytkownika (`xec host-operator --user-pair`), obserwacja i dostarczenie planu `userDeploymentPolicy` zgodnego ze schematem 1 oraz wykonanie lub obserwacja zatwierdzonego rezydującego polecenia pary użytkownika (`xec update deploy <policy>` z `kind: 'user'`). |

To są nazwy poleceń. Aby sprawdzić wymagane dane wejściowe, użyj opcji `--help`
przypiętego CLI. Tylko operacja `apply` przejścia może zażądać przejrzanego
przełączenia. Zarówno `apply`, jak i `recover` wymagają oryginalnego skrótu
przygotowania w `--review`, oprócz skrótu odbiorcy w `--recipient-review`.

### Uruchomienie pustego hosta Linux jako rezydującego węzła podrzędnego {#commission-empty-linux-slave}

W przypadku czystego hosta **Debian lub Ubuntu x86-64** z systemd i
zarejestrowanym punktem końcowym SSH dla użytkownika `root` (przypięty klucz
hosta oraz podstawowe narzędzia dzierżawy `flock`, `timeout`, `sync` — bez
wymaganego środowiska Node, globalnego npm ani kopii roboczej projektu) możesz
jednorazowo opublikować na kontrolerze zweryfikowaną dystrybucję Linux x64
`v24.10.0` i przeprowadzić instalację z poziomu sekcji
[Konsola → Węzły](./console.md#nodes):

1. Na kontrolerze (działającym w wersji Node niezależnie zweryfikowanego
   natywnego SDK w `$OMNITRON_HOME/runtime/releases/<readerArtifact>`, z
   przypiętym archiwum tarball `@xec-sh/linux-fs` `0.13.10`) zakwalifikuj i
   opublikuj dokładnie to wydanie w katalogu
   `$OMNITRON_HOME/initial-node-catalog/<artifact>` (`inventory.json` i
   `verify-tree` z uprawnieniami `0600` w katalogu `0700`; operacja zwraca
   `activationAuthorized: false` i nigdy nie kontaktuje się z hostem
   docelowym):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Otwórz **Konsola → Węzły → Zainstaluj Omnitron** na zarejestrowanym węźle i
   potwierdź. W ramach jednej odnawialnej dzierżawy wdrożeniowej Xec kontroler
   weryfikuje system operacyjny, architekturę, systemd, rezerwę dyskową oraz brak
   wcześniejszych jednostek Omnitron, instaluje brakujące pakiety podstawowe
   przez `apt-get`, tworzy zablokowane konto `omnitron` z katalogiem domowym
   `/var/lib/omnitron-node` o uprawnieniach `0700` i włączonym mechanizmem
   linger w systemd, przesyła i weryfikuje środowisko uruchomieniowe przez
   `bootstrapReceiver`, wykonuje poniższą 3-etapową sekwencję początkowej pary
   systemowej, potwierdza identyfikatory PID wszystkich trzech ról (`ownerPid`,
   `guardianPid`, `backendPid`) oraz stan demona, rejestruje
   `/root/.omnitron/bin/node` i plik `config.json` na potrzeby kontrolowanych
   aktualizacji, włącza `omnitron-owner.service` oraz `omnitron-daemon.service`
   do automatycznego uruchamiania po restarcie i czyści tymczasowe pliki
   etapowania, zachowując weryfikator.

Jeśli na koncie usługi działa już rootless Docker
(`/run/user/<uid>/docker.sock`), pierwsze przygotowanie systemu przypina jego
zweryfikowany `DOCKER_HOST` w prywatnym rekordzie nadzoru; jeśli Docker nie jest
w ogóle zainstalowany na nienaruszonym początkowym węźle podrzędnym bez żadnych
obciążeń, [`DockerHealthIndicator`](./observability.md#dockerhealthindicator)
zgłasza `healthy` (`source: 'not-required'`) do czasu pojawienia się Dockera lub
obciążenia.

Podczas ręcznego uruchamiania pustego hosta Linux (gdy zarówno systemowy
menedżer systemd, jak i menedżer użytkownika zgłaszają brak usług
`omnitron-owner.service` oraz `omnitron-daemon.service`) wykonaj bezpośrednio
trzy oddzielne kroki:

1. Na dedykowanym koncie usługi bez uprawnień root (ze zmienną `OMNITRON_HOME`
   ustawioną na `~/.omnitron` tego konta) sprawdź i zapisz wyłącznie politykę
   rezydującego węzła podrzędnego (`config.json` z `executionHost.enabled: true`,
   śledzoną przez `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check`, a następnie
   `omnitron --json service initialize-system-slave <review>`.
2. Na tym samym dedykowanym koncie przygotuj jednostki systemowe poleceniem
   `omnitron service install --scope system --prepare`, a następnie opublikuj
   pierwszy prywatny rekord nadzoru (`supervision.json` i `execution/`, śledzone
   przez `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check`, a następnie
   `omnitron --json service publish-initial-system-plan <review>`.
3. Jako administrator hosta (`root`, korzystając z niezależnego zweryfikowanego
   środowiska uruchomieniowego w czystym środowisku z `HOME=/root` i bez
   zmiennych `OMNITRON_HOME`, `NODE_OPTIONS` ani `NODE_PATH`), przejrzyj,
   zainstaluj lub obserwuj zatrzymaną parę jednostek w `/etc/systemd/system`
   (zapisując znaczniki w `/var/lib/omnitron-system-pair` i kończąc działanie
   kodem `1` w przypadku stanu `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

W celu nienadzorowanego bezpośredniego zimnego zastąpienia A→C wszystkich trzech
ról w Linux systemd (w tym systemd 249, z dosłownymi argumentami `systemd-run`)
użyj `xec update deploy <policy>` lub `xec update host-auto <policy>`, gdy
kandydat C ogłasza `directPairRestartProtocol: 1` (zakwalifikowany na Node
`22.23.4` lub `24.10.0` z dwoma kolejnymi natywnymi potwierdzeniami kompilacji
`[A, C]` oraz próbą automatycznego wycofania po 3 nieprawidłowych kontrolach
stanu w ciągu co najmniej 30 s). Polecenie `xec update deploy` zapisuje
`acceptedUnits` (odciski SHA-256 jednostek owner/guardian) w `operation.json` na
potrzeby kolejnej rejestracji polityki, obsługuje pole `releaseTrees` w polityce
do weryfikacji zatwierdzonych przeniesień drzew aplikacji przed etapowaniem, przy
akceptacji i podczas wycofywania oraz usuwa wyłącznie zweryfikowane duplikaty
plików `runtime.tgz` ze skrzynki odbiorczej po trwałej akceptacji (natomiast
zwykłe kolejne instalacje odbiornika z `receiverRetentionProtocol: 1` wycofują
wyłącznie duplikaty `source/` i `runtime.tgz` z poprzedniego przesłania w ramach
dzierżawy, gdy pozostaje wystarczający budżet RPC — nigdy podczas `inspect` — a
po potwierdzonych zimnych aktualizacjach Linux w zakresie systemowym lub
użytkownika kontroler automatycznie wyprowadza kolejne zaakceptowane krawędzie
wdrożenia i wysyła oddzielną dzierżawę retencji —
`service system-transition retire --retention <hex>` lub
`service user-pair-retention --request <hex>` — weryfikując wszystkie cztery
lokalne magazyny SQLite, aktywne procesy oraz artefakty bieżące, wycofywania i
rozruchowe przed odłączeniem i usunięciem zastąpionego środowiska
uruchomieniowego oraz zarejestrowaniem zdarzenia audytu
`node.runtime.retention`). Przed przesłaniem dużych artefaktów sprawdź
przydzielone użycie dysku na hoście za pomocą
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(generuje potok tylko do odczytu sprawdzający przypięty odcisk SSH przed
uruchomieniem ograniczonego polecenia GNU `du` z priorytetem bezczynności lub
polecenia `df` sprawdzającego pojemność i i-węzły dla `/` i `/home` z opcją
`--tree capacity`). W przypadku hostów z menedżerem użytkownika Linux
(`kind: 'user'`) sprawdź zarejestrowany host w trybie tylko do odczytu
poleceniem `omnitron --json fleet rollout user-enrollment <file>`, zarejestruj
zweryfikowane archiwum operatora w katalogu
`$OMNITRON_HOME/user-pair-operators/<review>` za pomocą
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, a
następnie uruchom `xec update deploy <policy>`, aby wykonać etapowanie backendu
w ramach jednego przeglądu, wstrzymanie/weryfikację/zwolnienie bramy przypiętej
do wydania i odbiorcy (`omnitron stack maintenance --user-hold <hex>`),
przekazanie rezydującej parze użytkownika (`verifyManagedBoot`) oraz wycofanie
po akceptacji co najwyżej jednej nieopublikowanej kopii `.install-<token>`
należącej do wcześniej wycofanego, nieaktywnego instalatora. Użyj
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`,
aby oddzielić pobieranie archiwów od blokad czytnika względem przejrzanego pliku
`NATIVE.json` lub ponownie wykorzystać prywatne, zweryfikowane archiwum ZIP z
GitHub Actions;
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`,
aby zapieczętować niepotwierdzone bezpośrednie przygotowanie bez jego ponownego
uruchamiania;
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`,
aby jednorazowo odnowić zapieczętowany wybór uruchomieniowy zachowanych stosów
za pomocą niezależnego operatora odnowienia;
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`,
aby wycofać nieaktualny wpis `pending: 'prepare'` w lokalnym dzienniku po
zaakceptowanej bezpośredniej instalacji lub zweryfikowanym przeniesieniu
historycznym (nigdy w przypadku niepewnego zastosowania); oraz `xec host-client`,
aby wygenerować program uruchamiający o uprawnieniach `0700`, który obniża
uprawnienia root przez `runuser` na potrzeby wybranego CLI konta usługi.

**Jeśli odpowiedź została utracona**, zachowaj tę samą skrzynkę odbiorczą. W
przypadku instalacji odbiornika użyj `receiver inspect`. Dla dostarczenia
pasywnego porównaj `delivery inbox-status` z `delivery inspect`. W przypadku
przejścia sprawdź `system-transition status` / `observe` oraz oryginalne
potwierdzenia instancji i operatora przed rozważeniem odzyskiwania. Wysłanie
kolejnego żądania zastosowania może przerwać przełączenie, które jest już w
toku.

### Gdzie host przejmuje kontrolę {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` sprawdza zarejestrowany
punkt końcowy, konto i fizyczną instancję przed odebraniem plików;
`omnitron service receiver-completion` oraz `omnitron service receiver-retention`
obsługują pasywne finalizowanie odbioru i czyszczenie wcześniejszych transferów;
`omnitron service system-preview` odczytuje zarówno zachowane podglądy środowiska
uruchomieniowego, jak i zapisane wyniki testów rozruchu przy wycofaniu na koncie
usługowym; natomiast `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` z `--retention <hex>`) nadzoruje zweryfikowane
przejście pary usług systemd (przy czym ukryte polecenie `omnitron service system-seal`
zapieczętowuje niepotwierdzone bezpośrednie przygotowania, a ukryte
`omnitron service system-revalidate` jednorazowo odnawia zapieczętowany wybór
uruchomienia zachowanego stosu). Podczas uruchamiania pustego hosta dedykowane
konto wykonuje `initialize-system-slave` i `publish-initial-system-plan`,
a administrator root uruchamia `system-pair-initial`. W przypadku hostów
korzystających z menedżera użytkownika Linux polecenia
`omnitron service user-enrollment` (tylko do odczytu), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
ukryty worker `omnitron service user-pair-maintenance` oraz ukryty worker
`omnitron service user-pair-retention` obsługują rejestrację w trybie tylko do
odczytu, dzierżawione rozmieszczanie operatora, wiązanie planu, blokady bramy,
jednorazowe wykonanie i wycofywanie zastąpionych środowisk uruchomieniowych.
Uzgadnianie po stronie hosta pozwala zbadać przerwaną operację.
Dalszy rozruch po zewnętrznej podmianie wymaga osobnego skrótu `review-forward`.
`omnitron service system-transition-worker` jest ukrytym workerem uruchamianym
przez mechanizm przejścia. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hostów 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
[przewodnik finalizacji odbioru](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
[przewodnik wdrażania](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) oraz
[przewodnik pojemności klastra](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md),
aby poznać dane wejściowe kwalifikacji, warunki dopuszczania, polityki pojemności
replik oraz procedury odzyskiwania.

### Pojemność klastra i dopuszczanie przy wdrożeniach kroczących {#cluster-capacity-and-rolling-admission}

Zadeklaruj opcjonalne pole `capacity` (`StackCapacity`) dla stosu w pliku
`omnitron.config.ts`, aby obliczać wymaganą liczbę replik (`serving + reserveNodes`
na podstawie szczytowej liczby połączeń, szczytowej liczby żądań na sekundę i zapasu)
oraz opcjonalny minimalny koszt hosta. Wdrożenia kroczące w klastrze wstrzymują się
automatycznie, jeśli pozostaje mniej niż `required - 1` innych gotowych hostów
(z obserwacjami o wieku `<= 30s`), nadają priorytet właścicielowi migracji,
a następnie potwierdzonym pustym lub zatrzymanym slotom, i przypinają alokację baz
danych Redis dla całego stosu przed wyborem dla poszczególnych węzłów. Sprawdzaj
i przygotowuj rozszerzenia za pomocą polecenia
`omnitron topology capacity <project> <stack> [--draft]`.

## Wzorce wieloregionowe {#multi-region-patterns}

Używaj odrębnego identyfikatora klastra i osobnej autorytatywnej bazy danych dla
każdego niezależnego regionu. Wspólna wieloregionowa płaszczyzna sterowania wymaga,
aby każdy uczestnik był w stanie połączyć się z tą samą zapisywalną instancją
podstawową w ramach swojego budżetu czasowego dzierżawy. Niezależnie zarządzane
węzły mogą korzystać z inwentarza floty i replikacji bez dołączania do klastra.

## Utrata łączności i przełączanie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany przez podział sieci kontroler traci użyteczne uprawnienia, gdy
odnowienie dzierżawy nie powiedzie się lub minie lokalny termin ważności. Worker,
który nie może odczytać autorytatywnej instancji podstawowej, odrzuca nową
operację zatrzymania. Instancja zapasowa dostępna do odczytu nie może autoryzować
zatrzymania. Po odzyskaniu bazy danych porównaj przywróconą historię dzierżaw
z epokami zaakceptowanymi przez odbiorców. Starsza epoka lub sprzeczna
inkarnacja w tej samej epoce wymaga uzgodnienia. Zachowaj obecnych właścicieli
aplikacji i sprawdź potwierdzenia z węzłów przed ponowieniem częściowo wykonanej
operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdź stan klastra | `omnitron cluster status` |
| Zrzeknij się bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Zarejestruj węzeł | `omnitron node add --name N --host H ...` |
| Sprawdź wszystkie węzły | `omnitron node check` |
| Wyświetl członków floty i wstrzymania | `omnitron fleet list` |
| Nałóż wstrzymanie rozmieszczania (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Wznów członka po opróżnieniu | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Zwolnij opróżnionego członka offline (administrator) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Łączność z wybranym węzłem | `omnitron node check <id>` |
| Ćwiczenie dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgodnij metryki workera | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszej operacji.**
  Wymagaj aktualnej epoki w transakcji bazodanowej lub po stronie zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.**
  Wszyscy kandydaci muszą korzystać z jednego zapisywalnego źródła autorytatywnego,
  którego odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania peerów z dzierżawami PostgreSQL.** Przenieś
  wszystkich włączonych uczestników za pomocą zweryfikowanego planu przed
  dopuszczeniem skoordynowanych zadań.
- **Usuwanie wygasłych wierszy dzierżaw.** Resetuje to epoki izolujące (fencing);
  zwalniaj własność bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokadę.** Skonfiguruj skończone limity
  czasu pobierania połączenia z puli; operacje na dzierżawach mają już ograniczenia
  dla zapytań SQL i czasu oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o małym opóźnieniu.** To replikacja
  wsadowa z nominalnym 15-sekundowym cyklem pobierania (master pull). Do
  koordynacji między demonami w czasie rzeczywistym używaj bezpośredniego RPC do
  odpowiedniej usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle slave i oczekiwanie propagacji zmian.**
  Węzły slave podlegają konfiguracji mastera. Ręczne zmiany zostaną nadpisane
  przy następnej synchronizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce
  klastra w architekturze
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
