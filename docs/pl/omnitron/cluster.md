---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster + Flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu, operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Klaster + flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, koordynują je dwa podsystemy: **klaster** (wybór lidera, spójność płaszczyzny sterowania) oraz **flota** (inwentarz węzłów, zapytania międzywęzłowe).

Ta strona omawia oba te zagadnienia. Operatorzy środowisk jednowęzłowych mogą ją pominąć — żaden z tych mechanizmów nie uruchamia się bez ustawienia `cluster.enabled: true` ani zarejestrowanych węzłów floty.

Zweryfikowano względem `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do terminologii właściciela, strażnika, topologii węzłów i Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ----- | ------- | ---------- |
| Klaster | Lider / follower w małej grupie demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe na flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Replikacja wsadowa między demonami | `OmnitronSync` |

Demon w roli `role: master` stanowi płaszczyznę sterowania. Demon w roli
`role: slave` działa autonomicznie i synchronizuje się z powrotem z węzłem master poprzez
`OmnitronSync`. Opcjonalna koordynacja klastra obserwuje bieżącego posiadacza dzierżawy w bazie danych przez
`OmnitronCluster`; nie przenosi ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Zastosowanie |
| ----- | --- |
| Pojedyncza maszyna, brak potrzeby HA | Żadne z nich — domyślne `role: master`, brak klastra |
| Wiele maszyn, brak koncepcji lidera (każdy demon niezależny) | Flota — rejestracja węzłów, zapytania międzywęzłowe |
| Wiele kontrolerów wymagających współdzielonej obserwacji autorytetu | Opcjonalna koordynacja dzierżawy w PostgreSQL; efekty zewnętrzne nadal wymagają mechanizmu fencing po stronie odbiorcy |
| Wiele regionów z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym węzłem master | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z PostgreSQL jako źródłem autorytetu {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` zapisuje tożsamość kontrolera, nową inkarnację dla
każdego cyklu życia procesu, trwałą epokę dziesiętną oraz czas wygaśnięcia mierzony przez PostgreSQL.
Migracja `016_cluster_lease` tworzy tę tabelę za pośrednictwem fasady migracji Omnitron.
Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to dawną implementację wyborów między równorzędnymi węzłami (peer-election). `requestVote` oraz
`leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie może ogłosić się
liderem, zmienić kadencji ani stłumić wyborów. Wszystkie pozostałe metody RPC klastra
wymagają uwierzytelnionego autorytetu.

Pozyskanie i odnowienie dzierżawy są zatwierdzane synchronicznie. Kandydaci są serializowani przez
ten sam wiersz bazy danych; zwolnienie dzierżawy zachowuje epokę zamiast ją usuwać.
Nowy właściciel otrzymuje wyższą epokę. Wygasłe nadanie nie może zostać odnowione, a stary
właściciel nie może zwolnić dzierżawy swojego następcy. Ciągi dziesiętne zachowują epoki przekraczające
zakres bezpiecznych liczb całkowitych w JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy kandydaci muszą korzystać z tej samej zapisywalnej bazy danych. Jej polityka odzyskiwania/przełączania awaryjnego (failover)
musi zachowywać zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie
niezależne kworum Raft ani replikowany dziennik poleceń Omnitron.

### Autorytet i fencing efektów {#authority-and-effect-fencing}

Worker dopuszcza zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu podpisu Ed25519
kontrolera oraz odczytaniu bieżącej dzierżawy na zapisywalnej instancji głównej PostgreSQL.
Podpisany plan wiąże zarejestrowany klaster i węzeł, źródłowy projekt i stos, rewizję
właściciela, generacje aplikacji, niezmienne identyfikatory kontenerów oraz czas wygaśnięcia. Worker
zapamiętuje najwyższą zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza autorytet
pomiędzy wyłączeniem aplikacji, wycofaniem infrastruktury i usunięciem kontenerów.
Utrata dzierżawy może pozostawić częściowe zatrzymanie. Sprawdź wynik dla poszczególnych węzłów i przed
kontynuowaniem uzyskaj nowy plan od bieżącego lidera. Prace dopuszczone przed transferem mogą
zostać ukończone. Nieosiągalny węzeł pozostaje niepotwierdzony.

Użyj `PostgresLeaseStore.withLease` dla efektów w obrębie tej samej transakcji PostgreSQL.
Protokół odbiorcy obsługuje `stack.stop` oraz `stack.resume-installed`.
Odzyskiwanie wiąże ostatnie zatrzymanie węzła, generacje aplikacji, zachowane wydanie, konfigurację
uruchomienia i rozmieszczenie z nową podpisaną operacją. Każdy węzeł sprawdza aktywną
dzierżawę przed otwarciem swojego właściciela i przed wysłaniem każdego uruchomienia. Uruchomienie już
dopuszczone może zostać ukończone w trakcie transferu przywództwa. Późniejsze uruchomienia wymagają aktualnego
autorytetu. Plan odzyskiwania ma pięciominutowe okno dopuszczenia. Nowe wdrożenia oraz udostępnianie infrastruktury wymagają oddzielnych
adapterów odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications). Stanowe przełączenie awaryjne (failover) dodatkowo
wymaga bariery (fence) egzekwowanej przez usługę danych. Zobacz [bramki wdrożeniowe](./release-readiness.md).

Kontroler ogranicza lokalną świeżość jeszcze **przed** zapytaniem do bazy danych, używając
czasu monotonicznego oraz strażnika wygaśnięcia opartego na zegarze ściennym na wypadek uśpienia hosta (a także sprawdzając
`NodeLease.authorizeRenewal` przed przedłużeniem dzierżawy). Opóźniona odpowiedź
nie może rozpocząć nowego pełnego okresu ważności. Awaria bazy danych, utrata odnowienia lub wygasłe
potwierdzenie przełącza kontroler w tryb follower. Oczekujące żądania nie mogą go przywrócić
po zamknięciu ani po ustąpieniu lidera zleconym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` na współdzielonej bazie danych autorytetu.
Skonfiguruj środowisko usługi demona zmienną `OMNITRON_CLUSTER_DATABASE_URL`.
Nadaj kontrolerom uprawnienia `SELECT`, `INSERT` oraz `UPDATE` do tabeli `titan_database_leases`.
Workery wymagają jedynie `SELECT`. Połączenia zdalne wymagają `sslmode=verify-full`.
Stosuj politykę przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy dzierżawy.

Ustaw następujące pola w prywatnym pliku `$OMNITRON_HOME/config.json` instancji.
Użyj tego samego identyfikatora klastra dla wszystkich uczestników oraz unikalnego, stabilnego identyfikatora odbiorcy dla każdej
instalacji. Przypnij pasujący `nodeId` każdego celu w jego topologii stosu. Adres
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

Te dwa pola czasowe są opcjonalne. Każda dzierżawa musi obejmować co najmniej trzy interwały
heartbeat. Kontrolery potrzebują również lokalnej tożsamości floty do przeprowadzania wyborów. Trwała
rejestracja workera odrzuca brakującą konfigurację lub inną tożsamość przy restarcie.
Zwykłe floty z pojedynczym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Uprawnienia | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna autorytetu, epoka, obserwowany lider oraz świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie bieżącej epoki i odczekanie jednego interwału dzierżawy przed ponownym udziałem w rywalizacji |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler ma obecnie potwierdzone, świeże nadanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w `fencedOperations`.
W automatyzacji użyj `omnitron --json cluster status`. `participant` rozróżnia
kontroler, zarejestrowanego workera oraz samodzielnego demona. Workery raportują swoją zarejestrowaną
tożsamość. Starszy węzeł równorzędny bez usługi diagnostycznej zwraca nieznany udział
oraz niezerowy kod wyjścia CLI. Kontrola wstępna (preflight) odzyskiwania sprawdza osobno możliwości
właściciela procesu oraz zachowane dowody.
`term` jest dziesiętnym ciągiem znaków epoki lub `null`, gdy nie zaobserwowano żadnego autorytetu.
Wygasła obserwacja nie ma pola `leaderId`. Poprzednie pole `votedFor` zostało usunięte.
CLI raportuje ten sam autorytet i przyczyny, które są zwracane do diagnostyki węzłów w Console.

Jeśli nie można potwierdzić zwolnienia dzierżawy, ustąpienie lidera zgłasza błąd; lokalny
kontroler pozostaje zdegradowany, a dzierżawa w bazie danych wygasa w normalnym trybie. Nigdy nie
twierdzi, że inny kontroler już przejął rolę. Zamykanie procesu również
unieważnia oczekujące wyniki pozyskania/odnowienia przed zwolnieniem autorytetu.

### Granica aktualizacji {#upgrade-boundary}

Przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt wycofania (rollback)
przed podmianą backendu. Istniejące procesy master/slave nie wymagają włączenia
koordynacji klastra. Nie mieszaj starszych kontrolerów opartych na wyborach między węzłami z kontrolerami
dzierżawy w aktywnej płaszczyźnie sterowania: wyłącz starsze wybory u wszystkich
jej uczestników przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana
ani nie przenosi działających obciążeń, ani nie dowodzi bezpieczeństwa stanowego przełączenia awaryjnego.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy narzędzie do śledzenia skrótów konfiguracji, gdy uruchamianie klastra na kontrolerze zakończy się pomyślnie.
Narzędzie to udostępnia funkcje pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja
plików ekosystemu między kontrolerami nie jest podpięta do procesu uruchamiania demona. Wdrażaj
zweryfikowane deklaracje na każdym kontrolerze niezależnie.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Odrębna od klastrów. Flota to dowolny zbiór zarejestrowanych węzłów;
nie potrzebują one wyboru lidera.

| Metoda | Uprawnienia | Efekt |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według identyfikatora |
| `getSummary()` | viewer | Zagregowany stan zdrowia, liczby |
| `registerNode(registration)` | operator | Dodanie węzła do floty |
| `removeNode({nodeId})` | operator | Usunięcie |
| `setRole({nodeId, role})` | operator | Awans / degradacja |
| `drainNode({nodeId})` | operator | Nałożenie blokady rozmieszczania na punkt końcowy (`{ success, drainRevision }`); działające procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | operator | Zdjęcie blokady rozmieszczania, gdy heartbeat węzła jest świeży (`<= 30s`) i `drainRevision` się zgadza |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Zdjęcie blokady rozmieszczania na węźle offline i oznaczenie go jako offline |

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

`FleetSummary` raportuje również `drainingNodes` obok liczby węzłów online/offline. Opróżnianie (draining) nakłada blokadę dopuszczania na ten konkretny punkt końcowy (`host` bez rozróżniania wielkości liter + `port`), dzięki czemu nowe rozmieszczenia go pomijają, podczas gdy działające obciążenia pozostają online aż do jawnej migracji lub zatrzymania.

### Żywotność floty {#fleet-liveness}

Harmonogram węzła master aktualizuje własny zarejestrowany wiersz w skonfigurowanym interwale kontroli stanu. Zdalny stan i łączność pochodzą ze sprawdzeń wobec zarejestrowanych węzłów oraz uwierzytelnionych obserwacji sieci mesh. Wywołujący nie może zaktualizować żywotności dowolnego węzła poprzez podanie jego identyfikatora.

Próg wykrywania stanu offline dla floty jest sterowany przez
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje rejestr na żywo; `OmnitronNodes` przechowuje
**zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH,
historię stanu zdrowia). Zakresy te częściowo się pokrywają, ale służą innym celom.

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
- **Wdrażanie i rejestracja w systemie Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` obok operacji dostarczania,
  podglądu, przejścia i parowania użytkowników (łącznie 56 metod publicznych).

### Paski dostępności {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca
historyczny stan zdrowia pogrupowany w segmenty czasowe. Aplikacja webowa używa
tego do zielono-żółto-czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako ułamek z zakresu `0.0–1.0`.
(Worker monitora stanu demona utrzymuje dłuższe
okno retencji — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ale dotyczą one przechowywania sprawdzeń, a nie domyślnego
okienkowania tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły podrzędne (slave) lokalnie zbierają
metryki, logi, ślady (traces) oraz zdarzenia alertowe. Węzeł główny (master) pobiera paczki przez
uwierzytelnione połączenie Netron co 15 sekund, przetwarza je, a następnie potwierdza
zaakceptowane, zduplikowane lub jawnie odrzucone identyfikatory. Wpisy zakończone błędem pozostają oczekujące.

| Metoda | Działanie |
| ------ | --------- |
| `drainBuffer({limit?})` | Po stronie slave: pobiera oczekujące dane bez czekania na okresową synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwalnia identyfikatory i zapisuje ich wynik: zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzone bajty/wiek kolejki, trwała historia potwierdzeń, ciągły postęp oraz odnotowane straty |

W przypadku zachowanej historii użyj `readUnverifiedMetrics` i `acknowledgeReconciliation`
poprzez [uzgadnianie kontrolera](#reconcile-historical-metric-receipts).
Metody przeznaczone wyłącznie dla maszyn `issueAlertDrill` oraz `inspectAlertDrill` obsługują
stronę robota (worker) w [teście dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

W przypadku zarejestrowanych węzłów kontroler zawsze otwiera tunel SSH Xec do demona i przekazuje swój token typu bearer wyłącznie do numerycznego nasłuchiwacza loopback. Sam osiągalny publiczny port TCP pozwala jedynie na sondowanie aktywności (liveness probe). Wbudowany mechanizm połączeń mesh generuje pięciominutowe poświadczenie `service_role` dla każdego węzła. Odnawia je na tym samym peerze Netron na 30 sekund przed wygaśnięciem, łącząc równoległe wywołania i odczyty sygnałów heartbeat. Tunel SSH oraz trwające operacje pozostają aktywne. Węzeł niezależnie weryfikuje podpisaną tożsamość oraz jej czas wygaśnięcia przy każdym wywołaniu.

Odnowienie poświadczeń ma dziesięciosekundowy limit czasu. Niepowodzenie wstrzymuje wysłanie oczekującej operacji i ponownie nawiązuje połączenie ze świeżym poświadczeniem; nie ponawia ono mutacji aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, natomiast przekroczenie czasu transportu nie zakłada błędnego sekretu. Status mesh udostępnia `credentialExpiresAt`, `credentialRefreshedAt` i `lastCredentialError` bez samego materiału poświadczeń. CLI i Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Zaktualizuj węzeł główny przed węzłami podrzędnymi podczas wprowadzania wygasania tokenów na wywołanie: starsze węzły główne nie potrafią odnowić tożsamości dopuszczonego peera. Niestandardowy dialer może dostarczać `refreshCredential` i `expiresAt`; poświadczenia nieodnawialne wymagają nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może badać aktywność, ale nie może replikować.

Uwierzytelnianie mesh wymaga od zdalnego demona potwierdzenia podmiotu `service_role` o skończonym czasie wygaśnięcia. Ping potwierdza osiągalność. Odczyt wersji wydania na potrzeby dopuszczenia, odpytywanie skrzynki wychodzącej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego peera. Wiele zarejestrowanych identyfikatorów węzłów wskazujących ten sam adres demona sprawia, że adres ten jest niedostępny do sterowania do czasu usunięcia niejednoznaczności rejestracji.

Wdrożenia stosów wykorzystują ten sam zarejestrowany host demona, port i opcjonalny identyfikator węzła co sieć mesh. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie przed wysłaniem przez SSH.

Podczas inicjowania SSH porównaj zaobserwowany odcisk palca hosta z niezależnie zaufaną kopią przed jego zatwierdzeniem. Automatyzacja używa zarejestrowanego przypięcia (pin) dla dokładnego hosta, portu SSH i użytkownika. Bez przypięcia Xec wymaga istniejącego pasującego wpisu w pliku `known_hosts` konta kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim będzie mogła otrzymać poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Zaprojektowane z myślą o replikacji **ostatecznie spójnej** (**eventually consistent**):
- Węzły slave buforują włączone kategorie danych w lokalnym SQLite WAL z ustawieniem `synchronous=FULL`. Skonfigurowany budżet bajtów może usunąć najstarsze niedostarczone wpisy; takie straty są odnotowywane.
- Pobieranie przez mastera zostaje wznowione po uwierzytelnionym ponownym połączeniu; wpisy z błędem pozostają zbuforowane.
- Ponawianie połączenia stosuje wykładnicze wycofywanie (exponential backoff); procesy aplikacji działają dalej niezależnie.
- Idempotentne paczki — bezpieczne do ponawiania.
- Rozwiązywanie konfliktów: dla konfiguracji wygrywa znacznik czasu mastera; dane
  slave są wyłącznie dopisywane (append-only).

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

Jeśli master jest niedostępny, aplikacje na węzłach slave działają dalej niezależnie. Replikacja
przechowuje dane do limitu skonfigurowanego budżetu bufora. Po powrocie mastera oczekujące
dane są opróżniane w kolejnych cyklach; status zachowuje również dowód ewentualnej utraty.

### Osobne odczytywanie połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz szczegóły węzła w Console stosują tę samą interpretację
za pośrednictwem bezpiecznego dla przeglądarek punktu wejścia `@omnitron-dev/omnitron/sync-reading`:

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

Połączony kanał RPC potwierdza osiągalność, a nie replikację. Przed zgłoszeniem postępu
przez mastera wymagany jest świeży status. Pusta kolejka jest opróżniona; niedawne
potwierdzenie przy młodej kolejce oznacza dotrzymywanie kroku. Stare oczekujące dane oznaczają nadrabianie zaległości,
a kolejka bez niedawnego potwierdzenia jest opóźniona. Czasy trwania mierzone są
na węźle źródłowym, dzięki czemu rozbieżność zegarów hostów nie generuje pozornych opóźnień.

Nowe węzły raportują dokładną liczbę bajtów ładunku UTF-8. `bufferSize` obejmuje oczekujące ładunki;
`retainedBufferSize` uwzględnia również zwolnione wpisy oczekujące na retencję. Żadna z tych wartości
nie oznacza rozmiaru plików SQLite, jego indeksów ani WAL w systemie plików. Singleton utrzymywany przez
wyzwalacze transakcyjne wraz z wyszukiwaniem po indeksach dostarcza status bez skanowania
całej kolejki przy każdym odpytaniu. Starsze schematy korzystają z mierzonego trybu awaryjnego.

Opcjonalny obiekt `evidence` przetrwa wymianę demona oraz zwykłą retencję:

| Pole | Znaczenie |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; dla wcześniejszych danych nie zakłada się żadnych gwarancji |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągła sekwencja, która nie jest już oczekująca; może obejmować odrzucenia lub usunięcia (evictions) |
| `committedThrough` | Ciągłe, trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone przez pierwotne zatwierdzenie w bazie danych lub późniejsze uzgodnienie powiązane z ładunkiem |
| `discardedRows` | Trwale odrzucone wpisy zwolnione po zapisaniu odmowy |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Utrwalone znaczniki czasu dla potwierdzonych zatwierdzeń i znanych strat |
| `reconciliation` | Późniejsze `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje tę zapisaną epokę począwszy od `firstTrackedId`.
Starsze zbuforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiornik pochodzi sprzed wprowadzenia
rozliczania potwierdzeń. Ten brak nie dowodzi ani trwałości zapisu, ani utraty;
znajdują się one poza tą granicą uzgadniania i nie są po cichu poświadczane.

Te pola sekwencyjne są łańcuchami znaków, co pozwala zachować precyzję liczb całkowitych. Granica
przed pierwszym śledzonym wpisem oznacza, że nie udowodniono jeszcze żadnego ciągłego potwierdzenia.
Liczniki dotyczą wskazanej epoki śledzenia. Straty pozostają widoczne nawet wtedy, gdy
kolejka stanie się pusta; restart lub przebieg retencji nie może ich wymazać.

Master utrwala wynik każdego potwierdzenia w tej samej transakcji co jego dane.
Utracona odpowiedź i powtórzona paczka zachowują ten wynik: wcześniejsze odrzucenie nigdy
nie staje się zatwierdzonym duplikatem. Jeśli zapis odrzucenia się nie powiedzie, źródło utrzymuje
ten wpis jako oczekujący. Począwszy od migracji `015_persistent_metrics`, metryki są
zapisywane przez adapter PostgreSQL frameworka Titan w tej samej transakcji. Pomyślne
potwierdzenia dowodzą zatem zatwierdzenia zarówno ładunku, jak i jego wpisu w rejestrze (ledger). Oryginalny
znacznik czasu pomiaru oraz uwierzytelniony węzeł źródłowy są zachowywane.

Na zaktualizowanych demonach slave adapter SQLite frameworka Titan zapisuje historię wykresów oraz
skrzynkę wychodzącą replikacji (outbox) w jednej transakcji. Błąd zapisu do outboxa wycofuje oba zapisy;
ponowienia z tymi samymi identyfikatorami próbek nie kolejkują duplikatów. Zastępuje to
znacznik odpytywania (watermark), który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa
niedostarczonych wpisów z outboxa.

Historyczne wpisy `unverifiedRows` nie są automatycznie promowane przez aktualizację. Starszy
docelowy magazyn w pamięci mógł otrzymać wartości bez utrwalenia ich oryginalnych
próbek. Starsze węzły mogą natychmiast otrzymywać nowe trwałe potwierdzenia, ale wymagają
własnej aktualizacji backendu, aby zyskać atomowy lokalny outbox. Limity bufora i liczniki znanych strat
nadal obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj `omnitron --json node reconcile <node>`, aby sprawdzić zachowane, zwolnione wpisy
metryk. Dodaj `--restore`, jeśli zamierzasz naprawić zidentyfikowaną historię.
Strony są ograniczone liczbą wpisów i bajtów, utrwalają epokę/granicę źródła oraz zwracają
kursor kluczowy (keyset cursor). Zwykłe zbieranie i replikacja działają dalej niezależnie.

Próbka pasuje tylko wtedy, gdy zgadzają się jej nazwa metryki, aplikacja, węzeł źródłowy, etykiety,
oryginalny znacznik czasu oraz wartość. Przepróbkowane wykresy nie są dokładnymi próbkami źródłowymi.
Ponowne użycie tożsamości z inną treścią powoduje błąd transakcji. Brakująca historia
jest przywracana przy użyciu tej samej stabilnej tożsamości próbki i adaptera PostgreSQL frameworka Titan co
zwykłe przyjmowanie danych. Przywrócenie starego punktu nie nadpisuje najnowszej wartości wskaźnika (gauge).

Dziennik `sync_reconciliations` na masterze zapisuje nowy dowód `present` lub `restored`,
skrót ładunku, tożsamość próbki, epokę źródła, pierwotny wynik w rejestrze,
identyfikator potwierdzenia oraz czas weryfikacji. Przywrócone próbki, dowody i liczniki podsumowujące
są zatwierdzane razem. Pierwotne stwierdzenie `sync_ingested` jest zachowywane: dzisiejsza naprawa
nie dowodzi, że starszy odbiornik zatwierdził dane podczas ich pierwotnego dostarczenia.

Po stronie źródła dowód musi pasować do wciąż zachowanego niezmiennego ładunku i epoki.
Jego dziennik, zmniejszenie `unverifiedRows` oraz zwiększenie `committedRows`
zatwierdzają się w jednej transakcji SQLite WAL/FULL. Potwierdzenie rezerwuje
pisarza SQLite przed odczytaniem migawki źródła, dzięki czemu równoległe przyjmowanie danych na żywo
nie może unieważnić odroczonej eskalacji odczytu do zapisu. Oryginalne `syncOutcome` i `syncedAt`
pozostają niezmienione. Powtórzone strony i utracone odpowiedzi nie mogą policzyć ani przywrócić wpisu
dwukrotnie. Po awarii ponów ten sam kursor; reset kolejki ani przywracanie bazy danych nie są
potrzebne. Inne kategorie, usunięte ładunki, odrzucone wpisy, kolidująca zawartość
oraz inna epoka nie mogą być poświadczone tą ścieżką odzyskiwania metryk.

Opcjonalny dziennik ma własną historię `sync_reconciliation_migrations` chronioną sumami kontrolnymi,
korzystającą z publicznego mechanizmu migracji Omnitron przez Titan/Kysera. Dodaje on
dwie tabele i pozostawia główny rejestr bez zmian. Zweryfikowany worker zbudowany z
tego samego kodu może uzgadniać starszy węzeł równolegle z jego działającym demonem, bez
zmiany własności aplikacji ani jednostek usług. Przypnij i zweryfikuj workera, użyj
istniejących natywnych zależności węzła i najpierw przetestuj ponowne otwarcie jego bazy danych w
starszym środowisku uruchomieniowym. Zwykłe CLI korzysta z RPC i nigdy nie instaluje workera niejawnie.

Przywracanie respektuje `monitoring.metrics.historyMaxAge`; już zatwierdzone dane brakujące
po retencji nie są po cichu wskrzeszane. Dowód rejestruje przeszłe zatwierdzenie, a nie
bezterminowe zachowanie ładunku czy dostępność repliki lub kopii zapasowej. Dzienniki dowodów przechowują
skróty i tożsamości niezależnie od retencji wykresów i kolejek, bez pełnych
ładunków. Dopóki pozostaje jakakolwiek nierozwiązana luka historyczna lub odnotowana strata,
ciągła granica jest zachowawcza i może pozostać na swoim poprzednim progu. Przesuwa się
poza tę niepewność dopiero wtedy, gdy wszystkie luki zostaną rozliczone i nie pozostanie żadna znana strata. CLI i Console odróżniają liczby zweryfikowane/przywrócone od nierozwiązanej
historii; nieczytelny dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia sprzed potwierdzeń dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają pierwotnego, trwałego dowodu dostarczenia. Zwykłe polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny audyt zachowanej historii pozwala ustalić, co aktualnie istnieje, bez nadpisywania pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj następującą kolejność:

1. Zabezpiecz spójne migawki SQLite na ich węzłach źródłowych, zanim retencja kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki oraz kopie zapasowe PostgreSQL; wyklucz bazy walidacyjne i syntetyczne rekordy smoke-testów.
2. Zweryfikuj nakładające się tożsamości źródeł względem ich pełnej zawartości. Połącz powtarzające się migawki według pierwotnej sekwencji bufora lub UUID logu. Zapisz skróty (hashe) plików źródłowych, dokładne granice czasowe, liczby wierszy oraz wszelkie brakujące zakresy sekwencji.
3. Porównaj ograniczone strony z bazą docelową. Metryka musi zgadzać się co do pierwotnej nazwy, wartości, znacznika czasu oraz znormalizowanych etykiet. Przepróbkowany wskaźnik (gauge) nie jest pierwotnym pomiarem. Stare logi SQLite zachowywały milisekundy zamiast przesyłanej sekwencji mikrosekundowej: porównuj z zachowaną precyzją, uwzględniając wszystkie pola strukturalne oraz liczbę identycznych rekordów.
4. Przywracaj wyłącznie brakujące, kwalifikujące się rekordy. `reconcileHistoryPage` korzysta z adaptera transakcyjnego PostgreSQL z Titan; ładunki (payloads), dowody stron oraz liczniki postępu są zatwierdzane razem przy użyciu trwałych ustawień PostgreSQL. Utrzymuj uwierzytelniony transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron jawnie określone w zweryfikowanym workerze utrzymaniowym. Demon nigdy nie instaluje ani nie uruchamia go niejawnie.
5. Powtórz porównanie zawartości w trybie tylko do odczytu po zakończeniu odzyskiwania. Zachowaj migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy lub ograniczenia precyzji.

Surowe pliki mogą dostarczyć dodatkowych zdarzeń nieobecnych w migawkach bazy danych. Zachowaj oryginalne pliki na ich hoście, w tym stały zakres bajtów dla aktywnych plików. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu i jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość strukturalną, jak i czas oraz komunikat istniejącego zdarzenia: niezgodność metadanych stanowi jawny przypadek nierozwiązany, a nie pozwolenie na dodanie duplikatu czy nadpisanie starego wiersza. Zachowaj zarchiwizowane wiersze bez daty i niekompletne rekordy wielowierszowe; liczba fizycznych wierszy nie jest liczbą utraconych zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie za pomocą dodatkowych dowodów tożsamości. Na przykład dwa sąsiadujące rekordy cyklu życia mogą wskazywać różne wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne wiersze, ich hashe oraz wszystkie zapisane pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama różna wartość metadanych nie przesądza o tym, czy zdarzenie jest brakujące, czy to samo zdarzenie zostało przekształcone.

Zapisz zweryfikowane odzyskiwanie jako nowy `HistoryManifest` z polem `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`), `evidenceDigest` oraz zwięzłym `explanation`. Odwołanie musi pasować do już zweryfikowanego źródła w tym samym węźle i kategorii, o znanej dodatniej liczbie braków równej oczekiwanej liczbie rekordów nowego źródła. Pierwotny manifest i dowody stron pozostają niezmienione. Nieznane liczebności, zmienione odciski (fingerprints), konkurencyjne odzyskiwania oraz wygasłe rekordy nie mogą zamknąć luki. Dopiero końcowa transakcja zawierająca każdy oczekiwany wiersz oraz poprawny łańcuch hashy ujawnia osobny dowód odzyskania. Są to zweryfikowane operacje utrzymaniowe, a nie nowe RPC przyjmujące dowolne flagi rozwiązywania.

`sync_history_sources` przechowuje niezmienne manifesty i postęp; `sync_history_pages` przechowuje uporządkowane hashe stron oraz wyniki zatwierdzeń. Ich osobna historia migracji z sumami kontrolnymi korzysta z mechanizmu uruchamiającego Omnitron/Titan/Kysera. Strony tworzą łańcuch hashy, którego końcowy skrót (digest) i łączna liczba wierszy muszą zgadzać się z manifestem źródła. Utracona odpowiedź może ponownie odtworzyć tę samą stronę; zmienione dane, przerwany łańcuch lub sprzeczna tożsamość powodują błąd transakcji. Częściowy import pozostaje jawnie częściowy. Normalne przyjmowanie danych (ingestion), bieżące wskaźniki (gauges), liczniki źródeł oraz własność aplikacji pozostają nienaruszone.

Sprawdź pokrycie za pomocą `omnitron node check <node>` lub rozwiń sekcję **History before receipts · coverage and gaps** w diagnostyce węzła w Console. Oba odczytują ten sam obiekt `history` DTO: granice czasowe źródła, sprawdzone/oczekiwane wiersze, liczby rekordów obecnych/przywróconych, czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka wyświetla swoje wyjaśnienie, czas weryfikacji oraz osobny identyfikator źródła w sekcji `resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta kolejka nie może zamienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk odrzuca punkty wykraczające poza horyzont historii. Brakujące logi spoza wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych archiwach źródłowych; nie są ponownie wstawiane tylko po to, aby znów zostać usunięte. Dowody zatwierdzenia opisują audyt w konkretnym momencie, a nie trwałe przechowywanie każdego ładunku. Kopie zapasowe bazy danych mogą niezależnie poświadczać istniejące UUID logów i ich pełną zawartość bez tworzenia drugiej kopii w tabeli produkcyjnej.

### Odtwarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj natywne aktualizacje demona obok działającej wersji. Pakiet zawierający `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator odrzuca wszelkie zmiany w tym pliku blokady przed opublikowaniem katalogu kandydata. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, jednak wersje ich zależności przechodnich nie są zamrożone. Dołącz i zweryfikuj plik blokady podczas przygotowywania powtarzalnego wdrożenia floty.

Instalacja i aktywacja są rozdzielone. Instalacja weryfikuje hash archiwum, instaluje pakiet w nowym katalogu równorzędnym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej kompletne potwierdzenie instalacji. Nie naprawia to działającego wydania w miejscu (in-place). Zależności natywne muszą być budowane i testowane pod kątem docelowego systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node; zamrożone środowisko uruchomieniowe macOS nie jest pakietem dla systemu Linux.

Demon, który wciąż jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu w celu pełnej aktualizacji węzła. Najpierw zarejestruj dokładny inwentarz uruchomionych i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi (service unit), stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, czy też udostępnia odwracalny kontrakt powiązania z frameworkiem. Przed pracami serwisowymi zweryfikuj na odizolowanych kopiach zarówno powiązanie kandydata, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zmian (rollbacku) zachowaj wydania aplikacji, poświadczenia oraz dane; nigdy nie przywracaj starej bazy replikacji na wpisy zebrane po utworzeniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje rozruchowe (bootstrap) wcześniej działających aplikacji za pomocą odizolowanego modułu odczytującego kandydata, używanego pliku wykonywalnego Node, argumentów preload, katalogu roboczego oraz środowiska prywatnego. Błąd odczytu blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub zależność zostanie powiązana ponownie; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentarzu ani w potwierdzeniach odzyskiwania. Identyczne ścieżki rozruchowe są sprawdzane jednokrotnie, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami powiązań i kondycji. Odczyt ma łączny limit czasu wynoszący dwie minuty. Waliduje to moduł ładujący (loader) względem bieżących powiązań aplikacji; nie zastępuje to testowania powiązań kandydata na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego (pinned) środowiska uruchomieniowego aplikacji zweryfikuj jego pełny fizyczny graf zależności npm, a także hashe pakietów i natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node posiada moduł wbudowany o tej samej nazwie; manifest podstawiający moduł wbudowany może przejść kontrolę hashy, a jednocześnie zawieść przy imporcie takim jak `process/`. Przechowuj weryfikator oraz migawkę zależności każdej rejestracji wraz z jej artefaktami i odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję każdej wcześniej uruchomionej aplikacji, uwierzytelnianie RPC oraz postęp replikacji. Sam działający demon nie spełnia tego warunku. [Przepływ przekazania backendu](./backend-handoff.md) staje się dostępny dopiero po osobno przygotowanym przejściu właściciela rezydującego (resident-owner); zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł główny (master) i węzły robocze niezależnie. Nowe węzły master dołączają wersjonowane potwierdzenie z polami `committedIds` oraz `discardedIds`; stare węzły ignorują dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia, rejestrując je jako niezweryfikowane. Worker, który wyłącznie wypycha dane do niestandardowego odbiornika, musi obsługiwać uwierzytelnione pobieranie (pull) przed aktualizacją swojego kontrolera. Przed przejściem do kolejnego etapu wdrożenia sprawdź, czy dostępny jest świeży stan sieci mesh oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo dopisywane wpisy używają w warstwie sieciowej trwałej losowej epoki bufora oraz sekwencji. Nowa lokalna baza danych nie może zatem kolidować z identyfikatorami poprzedniej bazy danych w rejestrze mastera. Potwierdzenie z innej epoki jest odrzucane. Przywrócenie migawki bazy danych nie jest równoznaczne z utworzeniem nowej bazy danych: przywróć cały jej stan łącznie i skoordynuj ponowne odtwarzanie z masterem. Nie kopiuj tabel ani nie resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron, opartego na Titan i Kysera. Zmiany schematu i historia migracji są zatwierdzane razem. Migracja ma charakter addytywny i nie posiada destrukcyjnego automatycznego wycofywania (rollbacku). Starsze mastery mogą potwierdzać nowe partie z węzłów, ale ich potwierdzenia pozostają niezweryfikowane. Po tym, jak węzeł zacznie emitować identyfikatory kwalifikowane epoką, obniżenie wersji (downgrade) jego binarium wymaga jawnego planu kompatybilności: starszy producent wróciłby do identyfikatorów numerycznych i mógłby ponownie wysłać oczekujący wpis pod innym kluczem rejestru. Kontrole kompatybilności backendu obejmują zarówno rejestry migracji mastera, jak i lokalnych węzłów. Migracja mastera `014_replication_receipts` oznacza historyczne wyniki jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie można wiarygodnie wywnioskować. Rejestr deduplikacji ma okno retencji; nie jest nieograniczonym archiwum typu exactly-once.

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host Linux może odebrać zakwalifikowany operator oraz plan hosta,
podczas gdy jego bieżące usługi nadal działają. Dostarczenie i aktywację należy
traktować jako osobne zatwierdzenia. Użyj konta administratora i zachowaj
oryginalne identyfikatory skrzynek odbiorczych, skróty manifestów oraz przeglądy
dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Odczytuje rekord kontrolera bez nawiązywania połączenia z węzłem. |
| Przyjęcie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogowy oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | Operacja `review` zwraca skrót. Operacje `install` i `inspect` wymagają tego skrótu oraz oryginalnego manifestu. Budżety wolumenów przed transferem i po rozpakowaniu rezerwują `runtimeReserveBytes` (1/64 pojemności, 1–8 GiB) powiększone o archiwum, weryfikator, źródło, kopię i zaokrąglenie w `/root` oraz `/root/.omnitron-maintenance/runtime/releases` (gdy dostępne są pełne odczyty wolumenów, odmowy z powodu deficytu dołączają dokładne braki bajtów dla każdej roli). Potwierdzone odmowy rezerwacji przed kopiowaniem rejestrują `runtime-copy-refused` (`copy-refused.json`, zdarzenie audytu `refused-before-copy`); pusty slot o nieznanym wyniku rejestruje `passive-receiver-vacancy` (`replayAuthorized: false`). Użyj `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` z niezależnie zainstalowanym inspektorem, aby dokończyć nierozstrzygnięty pasywny odbiornik bez ponownego uruchamiania pierwotnej instalacji. Wycofanie przesłanego pasywnego odbiornika zapisuje trwałe potwierdzenie `upload-retired.json`, dzięki czemu kolejne etapowanie katalogowe uruchamia `verify-tree` wyłącznie na wycofanych slotach przed powrotem do zwykłego transferu katalogowego. Instalacja nie zmienia wybranego środowiska uruchomieniowego. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka odbiorcza i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z `review`. Użyj go dla `operator` lub `plan` oraz późniejszych `inbox-status` lub `inspect`. Etapowanie katalogowe jądra (`stageCatalogRuntime`) ponownie wykorzystuje zachowany plik `runtime.tgz` zweryfikowanego pasywnego odbiornika przez stdin bez ponownego przesyłania identycznych bajtów. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu**, jej manifestu, przeglądu odbiorcy oraz rewizji natywnego wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczbę aplikacji i kontenerów. |
| Obserwacja, zapieczętowanie lub ponowna walidacja bezpośredniego przełączenia | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` weryfikuje zachowane podglądy środowiska uruchomieniowego oraz zapisany rozruch wycofania (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` ujawnia jedną ograniczoną diagnostykę `refusal-<hostReview>-<uuid>.json` w razie błędu bez powtarzania etapu prepare; `observe-external --review <sha256>` uzgadnia niezależnie ukończoną instalację bezpośrednią na nieuruchomionym planie w schemacie 5 przy użyciu zaakceptowanego przez host skrótu potwierdzenia `runtime update status --journal`; `system-seal` (lub `xec update seal-deploy`) pieczętuje niepotwierdzone przygotowanie bezpośrednie za pośrednictwem niezależnego zweryfikowanego operatora bez rozpoczynania podmiany; `system-revalidate` (lub `xec update revalidate-deploy`) jednorazowo odnawia zapieczętowany wybór uruchomienia z zachowanym stosem za pośrednictwem niezależnego operatora odnowienia z trwałymi wpisami próby/potwierdzenia/weryfikacji (`node.system-transition.revalidate.<op>`). |
| Para menedżera użytkownika Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Rejestracja tylko do odczytu (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), umieszczenie zakwalifikowanego archiwum operatora menedżera użytkownika (`xec host-operator --user-pair`), obserwacja i dostarczenie planu `userDeploymentPolicy` w schemacie 1 oraz wykonanie lub obserwacja zatwierdzonego polecenia rezydującej pary użytkownika (`xec update deploy <policy>` z `kind: 'user'`). |

To są nazwy poleceń. Użyj `--help` przypiętego CLI, aby sprawdzić wymagane dane wejściowe.
Tylko operacja `apply` przejścia może zażądać przejrzonego przełączenia. Zarówno `apply`,
jak i `recover` wymagają oryginalnego skrótu przygotowania w `--review`, oprócz
skrótu odbiorcy w `--recipient-review`.

#### Uruchamianie pustego hosta Linux jako rezydującego węzła podrzędnego {#commission-empty-linux-slave}

Na nowym hoście Linux bez zainstalowanych jeszcze usług systemd Omnitron (zarówno
systemowy menedżer systemd, jak i menedżer użytkownika zgłaszają brak
`omnitron-owner.service` oraz `omnitron-daemon.service`) uruchom zatrzymaną parę
jednostek w trzech oddzielnych krokach:

1. Na dedykowanym koncie usługowym bez uprawnień root (ze zmienną `OMNITRON_HOME`
   ustawioną na jego `~/.omnitron`) sprawdź i zapisz wyłącznie politykę rezydującego
   węzła podrzędnego (`config.json` z `executionHost.enabled: true`, śledzoną przez
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check`, a następnie
   `omnitron --json service initialize-system-slave <review>`.
2. Na tym samym dedykowanym koncie przygotuj jednostki systemowe poleceniem
   `omnitron service install --scope system --prepare`, a następnie opublikuj pierwszy
   prywatny rekord nadzoru (`supervision.json` i `execution/`, śledzony przez
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check`, a następnie
   `omnitron --json service publish-initial-system-plan <review>`.
3. Jako administrator hosta (`root`, używając niezależnego zweryfikowanego środowiska
   uruchomieniowego w czystym środowisku z `HOME=/root` oraz bez `OMNITRON_HOME`,
   `NODE_OPTIONS` ani `NODE_PATH`), przejrzyj, zainstaluj lub obserwuj zatrzymaną
   parę jednostek `/etc/systemd/system` (zapisującą znaczniki w
   `/var/lib/omnitron-system-pair` i kończącą z kodem `1` przy stanie `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Do bezobsługowej bezpośredniej wymiany na zimno A→C wszystkich trzech ról w Linux
systemd (w tym systemd 249, z użyciem dosłownych argumentów `systemd-run`) użyj
`xec update deploy <policy>` lub `xec update host-auto <policy>`, gdy kandydat C
ogłasza `directPairRestartProtocol: 1` (zakwalifikowany na Node `22.23.4` lub
`24.10.0` z dwoma kolejnymi natywnymi potwierdzeniami kompilacji `[A, C]`,
przećwiczony w automatycznym wycofaniu po 3 niezdrowych kontrolach w ciągu co
najmniej 30 s). `xec update deploy` utrwala `acceptedUnits` (odciski SHA-256
jednostek owner/guardian) w `operation.json` na potrzeby kolejnej rejestracji
polityki, obsługuje `releaseTrees` w polityce do weryfikacji zatwierdzonych
relokacji drzew aplikacji przed etapowaniem, przy akceptacji i przy wycofaniu
oraz usuwa wyłącznie zweryfikowane zduplikowane pliki `runtime.tgz` w skrzynkach
odbiorczych po trwałej akceptacji (podczas gdy zwykłe kolejne instalacje
odbiornika z `receiverRetentionProtocol: 1` wycofują wyłącznie duplikaty `source/`
i `runtime.tgz` z poprzedniego przesłania w ramach dzierżawy, gdy pozostaje
wystarczający budżet RPC — nigdy przy `inspect` — a po potwierdzonych
aktualizacjach na zimno w zakresie systemowym lub użytkownika na Linuksie kontroler
automatycznie wyznacza kolejne zaakceptowane krawędzie wdrożeń i wysyła osobną
dzierżawę retencji — `service system-transition retire --retention <hex>` lub
`service user-pair-retention --request <hex>` — weryfikując wszystkie cztery lokalne
magazyny SQLite, aktywne procesy oraz bieżące/wycofaniowe/rozruchowe artefakty
przed odłączeniem i usunięciem zastąpionego środowiska uruchomieniowego oraz
zapisaniem zdarzenia audytu `node.runtime.retention`). Przed przesłaniem dużych
artefaktów sprawdź przydzielone zużycie dysku hosta za pomocą `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(generuje potok Pipeline tylko do odczytu weryfikujący przypięcie SSH przed uruchomieniem
ograniczonego GNU `du` o priorytecie bezczynności lub `df` dla pojemności/i-węzłów
partycji `/` i `/home` z flagą `--tree capacity`). Dla hostów z menedżerem
użytkownika Linux (`kind: 'user'`) sprawdź zarejestrowany host w trybie tylko do
odczytu poleceniem `omnitron --json fleet rollout user-enrollment <file>`,
zarejestruj zweryfikowane archiwum operatora w
`$OMNITRON_HOME/user-pair-operators/<review>` za pomocą
`xec host-operator <commit> ... --user-pair [--native-archive <file>]` i uruchom
`xec update deploy <policy>` w celu jednoetapowego przeglądu i etapowania backendu,
wstrzymania/weryfikacji/zwolnienia bramy przypiętej do wydania i odbiorcy
(`omnitron stack maintenance --user-hold <hex>`), przekazania rezydującej pary
użytkownika (`verifyManagedBoot`) oraz wycofania po akceptacji co najwyżej jednej
nieopublikowanej kopii `.install-<token>` uprzednio wycofanego, martwego instalatora.
Użyj `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`,
aby oddzielić pobieranie archiwów od blokad odczytu względem przejrzanego `NATIVE.json`
lub ponownie wykorzystać prywatne zweryfikowane archiwum ZIP z GitHub Actions,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`,
aby zapieczętować niepotwierdzone przygotowanie bezpośrednie bez jego ponownego uruchamiania,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`,
aby jednorazowo odnowić zapieczętowany wybór uruchomienia z zachowanym stosem za
pośrednictwem niezależnego operatora odnowienia,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`,
aby wycofać przestarzały wpis `pending: 'prepare'` w lokalnym dzienniku po
zaakceptowanej instalacji bezpośredniej lub zweryfikowanej historycznej relokacji
(nigdy dla niepewnego `apply`), oraz `xec host-client`, aby wygenerować program
uruchamiający o uprawnieniach `0700`, który zrzuca uprawnienia root przez `runuser`
dla wybranego CLI konta usługowego.

**Jeśli odpowiedź zostanie utracona**, zachowaj tę samą skrzynkę odbiorczą. W przypadku instalacji przez odbiornik użyj
`receiver inspect`. W przypadku dostarczania pasywnego porównaj `delivery inbox-status`
z `delivery inspect`. W przypadku przejścia sprawdź `system-transition status` /
`observe` oraz oryginalne potwierdzenia instancji i
operatora, zanim rozważysz odzyskiwanie. Wysłanie kolejnego żądania zastosowania
może przerwać przełączanie, które jest już w toku.

### Gdzie host przejmuje kontrolę {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` weryfikuje zarejestrowany
punkt końcowy, konto oraz fizyczną instancję przed odebraniem plików;
`omnitron service receiver-completion` oraz `omnitron service receiver-retention`
obsługują finalizację pasywnego odbiornika i czyszczenie wcześniejszych przesłań;
`omnitron service system-preview` odczytuje na koncie usługi zarówno zachowane podglądy środowiska uruchomieniowego,
jak i zapisane kontrole rozruchu wycofania; natomiast
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` z flagą `--retention <hex>`) nadzoruje zweryfikowane
przejście pary systemd (przy czym ukryte `omnitron service system-seal` pieczętuje
niepotwierdzone bezpośrednie przygotowania, a ukryte `omnitron service system-revalidate`
jednokrotnie odnawia zapieczętowany wybór uruchomienia zachowanego stosu). W celu uruchomienia
pustego hosta dedykowane konto wykonuje `initialize-system-slave` i
`publish-initial-system-plan`, a administrator root uruchamia
`system-pair-initial`. Na hostach z menedżerem użytkownika systemu Linux polecenia
`omnitron service user-enrollment` (tylko do odczytu), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
ukryty worker `omnitron service user-pair-maintenance` oraz ukryty worker
`omnitron service user-pair-retention` obsługują rejestrację w trybie tylko do odczytu,
dzierżawione rozmieszczanie operatora, wiązanie planu, wstrzymania bramy, jednorazowe wykonanie
i wycofywanie zastąpionego środowiska uruchomieniowego. Uzgadnianie po stronie hosta pozwala na inspekcję przerwanej operacji.
Rozruch w przód po zewnętrznej wymianie wymaga osobnego skrótu `review-forward`.
`omnitron service system-transition-worker` jest ukrytym workerem
uruchamianym przez mechanizm przejścia. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hostów 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
[przewodnik finalizacji odbiornika](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
[przewodnik wdrożenia](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) oraz
[przewodnik pojemności klastra](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md),
aby poznać dane wejściowe kwalifikacji, warunki dopuszczenia, polityki pojemności replik oraz procedury odzyskiwania.

### Pojemność klastra i dopuszczanie kroczące {#cluster-capacity-and-rolling-admission}

Zadeklaruj opcjonalne pole `capacity` (`StackCapacity`) dla stosu w pliku `omnitron.config.ts`, aby
wyliczyć wymaganą liczbę replik (`serving + reserveNodes` na podstawie szczytowej liczby połączeń, szczytowej
liczby żądań na sekundę oraz zapasu) oraz opcjonalny minimalny koszt hosta. Kroczące wdrożenia
klastrowe zatrzymują się automatycznie, jeśli pozostaje mniej niż `required - 1` innych gotowych hostów
(z obserwacjami sprzed `<= 30s`), nadają priorytet właścicielowi migracji, a następnie
potwierdzonym pustym lub zatrzymanym slotom, oraz przypinają alokację baz danych Redis w skali całego stosu
przed wyborem poszczególnych węzłów. Sprawdzaj i przygotowuj zmiany za pomocą polecenia
`omnitron topology capacity <project> <stack> [--draft]`.

## Wzorce wieloregionowe {#multi-region-patterns}

Używaj osobnego identyfikatora klastra oraz bazy autoryzacyjnej dla każdego niezależnego regionu.
Pojedyncza płaszczyzna sterowania obejmująca wiele regionów wymaga, aby każdy uczestnik mógł połączyć się
z tą samą zapisywalną instancją główną w ramach swojego budżetu dzierżawy. Niezależnie administrowane węzły
mogą korzystać z inwentarza floty oraz replikacji bez rejestrowania się w klastrze.

## Utrata łączności i przełączenie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczne uprawnienia, gdy odnowienie nie powiedzie się lub
upłynie lokalny termin ważności. Worker, który nie może odczytać autoryzacyjnej instancji głównej,
odrzuca nowy efekt zatrzymania. Zapasowa instancja dostępna tylko do odczytu nie może autoryzować zatrzymania.
Po odzyskaniu bazy danych porównaj przywróconą historię dzierżaw z epokami
zaakceptowanymi przez odbiorców. Starsza epoka lub sprzeczna inkarnacja w ramach tej samej
epoki wymaga uzgodnienia. Zachowaj dotychczasowych właścicieli aplikacji i sprawdź
potwierdzenia węzłów przed ponowieniem częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| --- | --------- |
| Sprawdzenie stanu klastra | `omnitron cluster status` |
| Zrzeczenie się obecnego przywództwa (administrator) | `omnitron cluster step-down` |
| Rejestracja węzła | `omnitron node add --name N --host H ...` |
| Sprawdzenie wszystkich węzłów | `omnitron node check` |
| Wyświetlenie członków floty i blokad | `omnitron fleet list` |
| Nałożenie blokady umieszczania (opróżnianie) | `omnitron fleet drain <member-id> [--apply]` |
| Wznowienie opróżnionego członka | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Zwolnienie opróżnionego członka offline (administrator) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Łączność poszczególnych węzłów | `omnitron node check <id>` |
| Test dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgodnienie metryk workera | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszego efektu.** Wymagaj
  aktualnej epoki w transakcji bazodanowej lub po stronie zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.** Wszyscy
  kandydaci muszą korzystać z jednej zapisywalnej instancji autoryzacyjnej, której odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania peerów z dzierżawami PostgreSQL.** Przeprowadź wszystkich włączonych
  uczestników przez zweryfikowany plan przejścia przed dopuszczeniem skoordynowanej pracy.
- **Usuwanie wygasłych wierszy dzierżaw.** Powoduje to zresetowanie epok odgradzania; zwalniaj własność
  bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokady.** Skonfiguruj skończone limity czasu pozyskiwania połączeń z puli;
  operacje dzierżawy już ograniczają czas zapytań SQL oraz oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskim opóźnieniu.** Jest to replikacja
  wsadowa z nominalnym interwałem pobierania od mastera wynoszącym 15 s. Do koordynacji
  między demonami w czasie rzeczywistym używaj bezpośredniego RPC do odpowiedniej
  usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle podrzędnym w oczekiwaniu na propagację.**
  Węzły podrzędne zależą od konfiguracji mastera. Zmiany zostaną nadpisane przy
  kolejnej synchronizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce
  klastra w architekturze
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
