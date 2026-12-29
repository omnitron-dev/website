---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster i flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu i operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Klaster i flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, ich pracę
koordynują dwa podsystemy: **klaster** (wybór lidera, spójność
płaszczyzny sterowania) oraz **flota** (inwentarz węzłów, zapytania
międzywęzłowe).

Ta strona opisuje oba. Operatorzy środowisk jednowęzłowych mogą ją pominąć —
żaden z tych mechanizmów nie uruchamia się bez `cluster.enabled: true`
ani bez zarejestrowanych węzłów floty.

Zweryfikowano na podstawie `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do właściciela procesu (owner), guardiana,
topologii węzłów oraz terminologii Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | ID usługi |
| ----- | ------- | ---------- |
| Klaster | Lider / follower w małym zestawie demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe na flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Wsadowa replikacja między demonami | `OmnitronSync` |

Demon z `role: master` pełni rolę płaszczyzny sterowania. Demon z
`role: slave` działa autonomicznie i synchronizuje stan z węzłem master przez
`OmnitronSync`. Opcjonalna koordynacja klastra obserwuje aktualnego posiadacza
dzierżawy bazodanowej przez `OmnitronCluster`; nie przenosi automatycznie
własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Czego użyć |
| ----- | --- |
| Pojedyncza maszyna, brak wymagań HA | Żadnego — domyślne `role: master`, bez klastra |
| Wiele maszyn, brak koncepcji lidera (każdy demon niezależny) | Flota — rejestruj węzły i wykonuj na nich zapytania |
| Wiele kontrolerów wymagających współdzielonej obserwacji autorytetu | Opcjonalna koordynacja dzierżawą PostgreSQL; efekty zewnętrzne nadal wymagają fencingu po stronie odbiorcy |
| Środowisko wieloregionowe z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym węzłem master | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z autorytetem w PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` zapisuje tożsamość kontrolera, nową inkarnację dla
każdego cyklu życia procesu, trwałą dziesiętną epokę oraz czas wygaśnięcia
mierzony przez PostgreSQL. Migracja `016_cluster_lease` tworzy tę tabelę za
pośrednictwem fasady migracji Omnitron. Dostawca nie tworzy tabel podczas
uruchamiania.

Zastępuje to dawną implementację głosowania między węzłami. `requestVote` oraz
`leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie może ogłosić się
liderem, zmienić kadencji ani zablokować wyborów. Wszystkie pozostałe metody RPC
klastra wymagają uwierzytelnionego autorytetu.

Przejęcie i odnowienie zatwierdzane są synchronicznie. Rywalizujące kontrolery
serializują się na tym samym wierszu bazy danych; zwolnienie dzierżawy zachowuje
epokę zamiast ją usuwać. Nowy właściciel otrzymuje wyższą epokę. Wygasłe
przyznanie nie może zostać odnowione, a poprzedni właściciel nie może zwolnić
dzierżawy następcy. Łańcuchy dziesiętne pozwalają zachować epoki wykraczające
poza bezpieczny zakres liczb całkowitych w JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszystkie rywalizujące kontrolery muszą korzystać z tej samej bazy danych z
prawem zapisu. Jej polityka odzyskiwania i przełączania awaryjnego musi
zachowywać zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie
niezależne kworum Raft ani replikowany dziennik poleceń Omnitron.

### Autorytet i fencing efektów {#authority-and-effect-fencing}

Worker akceptuje zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu podpisu
Ed25519 kontrolera oraz odczytaniu bieżącej dzierżawy z zapisywalnej głównej
instancji PostgreSQL. Podpisany plan wiąże zarejestrowany klaster i węzeł,
źródłowy projekt i stos, rewizję właściciela, generacje aplikacji, niezmienne
identyfikatory kontenerów oraz czas wygaśnięcia. Worker zapamiętuje najwyższą
zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza autorytet pomiędzy
zatrzymaniem aplikacji, wycofaniem infrastruktury i usunięciem kontenerów.
Utrata dzierżawy może pozostawić częściowo zatrzymany stos. Przed kontynuowaniem
sprawdź wynik dla każdego węzła i uzyskaj nowy plan od aktualnego lidera. Prace
przyjęte przed przekazaniem roli mogą się zakończyć. Nieosiągalny węzeł pozostaje
niepotwierdzony.

Użyj `PostgresLeaseStore.withLease` dla efektów wykonywanych w tej samej
transakcji PostgreSQL. Protokół odbiorcy obsługuje `stack.stop` oraz
`stack.resume-installed`. Odzyskiwanie wiąże ostatnie zatrzymanie węzła,
generacje aplikacji, zachowane wydanie, konfigurację uruchamiania i rozmieszczenie
z nową podpisaną operacją. Każdy węzeł sprawdza aktywną dzierżawę przed otwarciem
swojego właściciela procesu i przed zleceniem każdego uruchomienia. Uruchomienie
już przyjęte może zakończyć się mimo przekazania przywództwa. Kolejne
uruchomienia wymagają aktualnego autorytetu. Plan odzyskiwania ma pięciominutowe
okno przyjmowania. Nowe wdrożenia oraz udostępnianie infrastruktury wymagają
osobnych adapterów po stronie odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).
Przełączanie awaryjne usług stanowych wymaga dodatkowo mechanizmu fencingu
egzekwowanego przez usługę danych. Zobacz [bramki wydania](./release-readiness.md).

Kontroler ogranicza lokalną świeżość danych jeszcze **przed** wysłaniem żądania
do bazy danych, wykorzystując czas monotoniczny oraz zabezpieczenie czasu
zegarowego przed zawieszeniem hosta. Opóźniona odpowiedź nie może rozpocząć
nowego pełnego okna ważności. Błąd bazy danych, utrata odnowienia lub wygasłe
potwierdzenie przełączają kontroler w rolę węzła podrzędnego (follower).
Oczekujące żądania nie mogą go przywrócić po zamknięciu procesu ani po ustąpieniu
zainicjowanym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` we współdzielonej bazie danych
autorytetu. Skonfiguruj w środowisku usługi demona zmienną
`OMNITRON_CLUSTER_DATABASE_URL`. Nadaj kontrolerom uprawnienia `SELECT`, `INSERT`
oraz `UPDATE` do tabeli `titan_database_leases`. Workery wymagają jedynie
`SELECT`. Połączenia zdalne wymagają `sslmode=verify-full`. Zastosuj politykę
przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy
dzierżaw.

Ustaw poniższe pola w prywatnym pliku `$OMNITRON_HOME/config.json` danej
instancji. Użyj tego samego identyfikatora klastra u wszystkich uczestników oraz
unikalnego, stabilnego identyfikatora odbiorcy dla każdej instalacji. Przypnij
odpowiadające `nodeId` każdego celu w topologii jego stosu. Adres węzła może się
zmieniać niezależnie od tożsamości, która zaakceptowała przydział.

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

Oba pola czasowe są opcjonalne. Każda dzierżawa musi obejmować co najmniej trzy
interwały sygnału heartbeat. Kontrolery potrzebują również lokalnej tożsamości
floty na potrzeby wyboru. Trwała rejestracja workera odrzuca brakującą
konfigurację lub inną tożsamość przy ponownym uruchomieniu. Zwykłe floty z
jednym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Uprawnienia | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, powód autorytetu, epoka, obserwowany lider i świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie tej epoki i odczekanie jednego interwału dzierżawy przed ponowną rywalizacją |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler ma obecnie potwierdzone, świeże przyznanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w `fencedOperations`.
W automatyzacji używaj `omnitron --json cluster status`. Pole `participant`
rozróżnia kontroler, zarejestrowanego workera oraz samodzielnego demona. Workery
raportują swoją zarejestrowaną tożsamość. Starszy węzeł bez usługi diagnostycznej
zwraca nieznany typ uczestnictwa oraz niezerowy kod wyjścia CLI. Kontrola
wstępna odzyskiwania sprawdza możliwości właściciela procesu oraz zachowane
dowody osobno.
`term` jest dziesiętnym łańcuchem epoki albo wartością `null`, gdy nie
zaobserwowano żadnego autorytetu. Wygasła obserwacja nie zawiera `leaderId`.
Dawne pole `votedFor` zostało usunięte. CLI raportuje ten sam autorytet i te
same powody, które trafiają do diagnostyki węzłów w Console.

Jeśli nie uda się potwierdzić zwolnienia dzierżawy, operacja ustąpienia zgłasza
błąd; lokalny kontroler pozostaje zdegradowany, a dzierżawa w bazie danych
wygasa normalnie. Nigdy nie twierdzi, że inny kontroler już przejął rolę.
Zamknięcie procesu również unieważnia oczekujące wyniki przejęcia i odnowienia
przed zwolnieniem autorytetu.

### Granica aktualizacji {#upgrade-boundary}

Przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt
wycofania (rollback) przed podmianą backendu. Istniejące procesy master/slave nie
wymagają włączonej koordynacji klastra. Nie mieszaj kontrolerów używających
dawnego głosowania między węzłami z kontrolerami opartymi na dzierżawie w jednej
aktywnej płaszczyźnie sterowania: wyłącz starszy mechanizm wyboru na wszystkich
uczestnikach przed dopuszczeniem nowego trybu koordynacji. Ta zmiana sama w
sobie ani nie przenosi działających obciążeń, ani nie dowodzi bezpieczeństwa
przełączania awaryjnego usług stanowych.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy moduł śledzenia skrótów konfiguracji, gdy uruchomienie klastra
powiedzie się na kontrolerze. Moduł udostępnia pomocniki do porównywania i
synchronizacji. Automatyczna dystrybucja plików ekosystemu między kontrolerami
nie jest podpięta do uruchamiania demona. Wdrażaj zweryfikowane deklaracje na
każdym kontrolerze niezależnie.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Oddzielna od klastrów. Flota to dowolny zbiór zarejestrowanych węzłów; nie
wymagają one wyboru lidera.

| Metoda | Uprawnienia | Efekt |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według ID |
| `getSummary()` | viewer | Zbiorczy stan zdrowia, liczby |
| `registerNode(registration)` | operator | Dodaj węzeł do floty |
| `removeNode({nodeId})` | operator | Usuń |
| `setRole({nodeId, role})` | operator | Awansuj / degraduj |
| `drainNode({nodeId})` | operator | Opróżnij ten węzeł z obciążeń |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Aktywność floty {#fleet-liveness}

Harmonogram procesu master aktualizuje własny wpis w rejestrze zgodnie ze
skonfigurowanym interwałem kontroli stanu. Informacje o kondycji i łączności
zdalnych maszyn pochodzą z kontroli obejmujących dodane węzły oraz z
uwierzytelnionych obserwacji sieci mesh. Wywołujący nie może zaktualizować
statusu aktywności dowolnego węzła, podając wyłącznie jego ID.

Próg wykrywania niedostępności we flocie określa wartość
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje aktywny rejestr; `OmnitronNodes` przechowuje
**zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH, historię
stanu zdrowia). Zakresy te częściowo się pokrywają, ale służą różnym celom.

Główne kategorie metod:

- **Inwentarz**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Łączność**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Historia**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Konfiguracja kontroli**: `getCheckConfig`, `setCheckConfig`
  (limity czasu ping/SSH/omnitron).

### Paski dostępności {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca historyczne dane o
stanie pogrupowane w przedziały czasowe. Aplikacja webowa używa ich do
wyświetlania zielonych, żółtych i czerwonych pasków dostępności.

| Parametr | Domyślnie (metoda RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako wartość procentową z
zakresu `0.0–1.0`. (Worker monitorowania stanu demona utrzymuje dłuższe okno
retencji — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ale regulują one przechowywanie wyników kontroli, a nie domyślne
okno czasowe tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji typu master-slave. Węzły podrzędne (slave) lokalnie
zbierają metryki, logi, ślady i zdarzenia alertów. Węzeł główny (master) pobiera
partie danych przez uwierzytelnione połączenie Netron co 15 sekund, przyjmuje
je, a następnie potwierdza identyfikatory zaakceptowane, zduplikowane lub jawnie
odrzucone. Nieudane wpisy pozostają jako oczekujące.

| Metoda | Działanie |
| ------ | ------ |
| `drainBuffer({limit?})` | Po stronie węzła podrzędnego: pobranie oczekujących danych bez czekania na cykliczną synchronizację |
| `ackDrained({ids, receipt?})` | Atomowe zwolnienie identyfikatorów i zapisanie ich wyniku jako zatwierdzonego, odrzuconego lub niezweryfikowanego |
| `getSyncStatus()` | Zmierzony rozmiar kolejki w bajtach i jej wiek, trwała historia potwierdzeń, ciągły postęp oraz odnotowane straty |

Dla zachowanej historii użyj metod `readUnverifiedMetrics` i `acknowledgeReconciliation`
w ramach [uzgadniania po stronie kontrolera](#reconcile-historical-metric-receipts).
Metody przeznaczone wyłącznie do komunikacji maszynowej — `issueAlertDrill` oraz
`inspectAlertDrill` — obsługują stronę procesu roboczego w ramach
[ćwiczenia dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

W przypadku węzłów ujętych w rejestrze kontroler zawsze otwiera tunel SSH Xec do demona i przekazuje swój token typu bearer wyłącznie procesowi nasłuchującemu pod numerycznym adresem pętli zwrotnej. Sam osiągalny publiczny port TCP pozwala jedynie na sondę żywotności. Wbudowany dialer sieci mesh wystawia pięciominutowe poświadczenie `service_role` dla każdego węzła. Odnawia je u tego samego partnera Netron na 30 sekund przed wygaśnięciem, łącząc współbieżne wywołania oraz odczyty sygnałów heartbeat. Tunel SSH i trwające operacje pozostają bez zmian. Węzeł niezależnie weryfikuje podpisaną tożsamość i jej termin ważności przy każdym wywołaniu.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie uniemożliwia wysłanie oczekującej operacji i nawiązuje nowe połączenie ze świeżym poświadczeniem; nie ponawia natomiast mutacji po stronie aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, podczas gdy przekroczenie czasu oczekiwania warstwy transportowej nie sugeruje, że sekret jest nieprawidłowy. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError`, bez samego materiału poświadczenia. CLI i Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Wprowadzając wygasanie tokenu dla pojedynczych wywołań, najpierw zaktualizuj węzeł główny, a dopiero potem węzły podrzędne: starsze węzły główne nie potrafią odnowić tożsamości przyjętego już partnera. Niestandardowy dialer może udostępniać `refreshCredential` oraz `expiresAt`; poświadczenia nieodnawialne wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe, nieuwierzytelnione połączenie może sprawdzić żywotność, ale nie może prowadzić replikacji.

Uwierzytelnianie w sieci mesh wymaga, aby zdalny demon potwierdził podmiot `service_role` ze skończonym terminem ważności. Ping dowodzi jedynie osiągalności. Odczyt wersji wydania na potrzeby dopuszczenia (admission), odpytywanie kolejki wyjściowej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego partnera. Jeśli wiele identyfikatorów węzłów w rejestrze wskazuje na ten sam adres demona, adres ten pozostaje niedostępny do sterowania, dopóki wpis nie stanie się jednoznaczny.

Wdrożenia stosów używają tego samego hosta demona, portu oraz opcjonalnego identyfikatora węzła z rejestru co sieć mesh. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie przed uruchomieniem SSH.

Podczas wstępnej konfiguracji SSH (bootstrap) porównaj zaobserwowany odcisk klucza hosta z niezależną, zaufaną kopią przed jego zatwierdzeniem. Automatyzacja wykorzystuje zapisany w rejestrze odcisk (pin) przypisany do dokładnego hosta, portu SSH i użytkownika. Bez takiego odcisku Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` na koncie kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim otrzyma poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Mechanizm zaprojektowano z myślą o replikacji **spójnej docelowo (eventually consistent)**:
- Węzły podrzędne buforują włączone kategorie danych w lokalnej bazie SQLite w trybie WAL z ustawieniem `synchronous=FULL`. Skonfigurowany budżet bajtów może wymusić usunięcie najstarszych niedostarczonych wpisów; takie straty są odnotowywane.
- Pobieranie danych przez węzeł główny jest wznawiane po uwierzytelnionym ponownym połączeniu; nieudane wpisy pozostają w buforze.
- Ponawianie połączenia wykorzystuje wykładnicze wydłużanie przerwy (exponential backoff); procesy aplikacji działają niezależnie.
- Idempotentne partie danych — bezpieczne do ponowienia.
- Rozwiązywanie konfliktów: dla konfiguracji wygrywa znacznik czasu węzła głównego; dane węzła podrzędnego są dopisywane wyłącznie na końcu (append-only).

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

Jeśli węzeł główny jest niedostępny (offline), aplikacje na węzłach podrzędnych
działają dalej niezależnie. Replikacja zachowuje dane do wysokości
skonfigurowanego budżetu bufora. Po powrocie węzła głównego oczekujące dane są
opróżniane podczas kolejnych cykli; status zachowuje również dowód ewentualnych
strat.

### Odrębny odczyt połączenia, zaległości i dostarczenia {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz widok szczegółów węzła w Console stosują
tę samą interpretację poprzez bezpieczny dla przeglądarki punkt wejścia
`@omnitron-dev/omnitron/sync-reading`:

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

Połączony kanał RPC potwierdza osiągalność, a nie replikację. Aby węzeł główny
zgłosił postęp, wymagany jest aktualny status. Pusta kolejka jest opróżniona;
niedawne potwierdzenie przy świeżej (krótko oczekującej) kolejce oznacza, że
węzeł nadąża. Stare oczekujące dane oznaczają nadrabianie zaległości, natomiast
kolejka bez niedawnego potwierdzenia oznacza opóźnienie. Czasy trwania są
mierzone na węźle źródłowym, aby rozbieżność zegarów hostów nie tworzyła
sztucznych opóźnień.

Nowe węzły raportują dokładny rozmiar ładunku w bajtach UTF-8. Pole `bufferSize`
obejmuje oczekujące ładunki; `retainedBufferSize` uwzględnia ponadto zwolnione
wpisy oczekujące na zakończenie okresu retencji. Żadna z tych wartości nie
stanowi rozmiaru plików bazy SQLite, jej indeksów ani pliku WAL w systemie
plików. Singleton utrzymywany przez wyzwalacze transakcyjne oraz wyszukiwania
indeksowane dostarczają status bez skanowania całej kolejki przy każdym
odpytaniu. Starsze schematy korzystają z mierzonego trybu awaryjnego.

Opcjonalny obiekt `evidence` przetrwa wymianę demona i standardową retencję:

| Pole | Znaczenie |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; dla wcześniejszych danych nie wywodzi się żadnych gwarancji |
| `producedThrough` | Najwyższy lokalny numer sekwencji wygenerowany w tym buforze |
| `releasedThrough` | Ciągły numer sekwencji, który nie oczekuje już w kolejce; może obejmować odrzucenia lub usunięcia z bufora |
| `committedThrough` | Ciągłe, trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone pierwotnym zatwierdzeniem w bazie danych lub późniejszym uzgodnieniem powiązanym z ładunkiem |
| `discardedRows` | Wpisy trwale odrzucone, zwolnione po zapisaniu odmowy |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu zapisania ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte z powodu lokalnych limitów bufora |
| `lastCommittedAt`, `lastLossAt` | Utrwalone znaczniki czasu potwierdzonych zapisów i znanych strat |
| `reconciliation` | Późniejsze wartości `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje bieżącą zapisaną epokę od
`firstTrackedId`. Starsze buforowane wiersze mogą mieć wartość
`syncOutcome = NULL`, ponieważ ich odbiornik powstał przed wprowadzeniem
rozliczania potwierdzeń. Ten brak nie dowodzi ani trwałości zapisu, ani straty;
wiersze te leżą poza tą granicą uzgadniania i nie są po cichu certyfikowane.

Te pola sekwencji są ciągami znaków, co zachowuje precyzję liczb całkowitych.
Granica sprzed pierwszego śledzonego wpisu oznacza, że nie udowodniono jeszcze
żadnego ciągłego potwierdzenia. Liczniki odnoszą się do wskazanej epoki
śledzenia. Straty pozostają widoczne nawet po opróżnieniu kolejki; restart ani
cykl retencji nie mogą ich wymazać.

Węzeł główny utrwala wynik każdego potwierdzenia w tej samej transakcji co jego
dane. Utracona odpowiedź i powtórzona partia zachowują ten wynik: wcześniejsze
odrzucenie nigdy nie zamienia się w zatwierdzony duplikat. Jeśli zapisanie
odrzucenia się nie powiedzie, źródło zachowuje ten wpis jako oczekujący.
Począwszy od migracji `015_persistent_metrics`, metryki są zapisywane poprzez
adapter PostgreSQL w Titan w tej samej transakcji. Udane potwierdzenia dowodzą
zatem zatwierdzenia zarówno ładunku, jak i odpowiadającego mu wpisu w dzienniku
(ledger). Pierwotny znacznik czasu pomiaru i uwierzytelniony węzeł źródłowy
zostają zachowane.

Na zaktualizowanych demonach podrzędnych adapter SQLite w Titan zapisuje
historię wykresów oraz kolejkę wyjściową (outbox) replikacji w jednej
transakcji. Nieudany zapis do kolejki wyjściowej wycofuje obie operacje;
ponowienia z tymi samymi identyfikatorami próbek nie dodają duplikatów.
Zastępuje to odpytywany znacznik postępu (watermark), który mógł pomijać
opóźnione próbki. Retencja wykresów nigdy nie usuwa niedostarczonych wpisów z
kolejki wyjściowej.

Historyczne wartości `unverifiedRows` nie są automatycznie promowane podczas
aktualizacji. Starszy punkt docelowy przechowujący dane w pamięci mógł odebrać
wartości bez trwałego zapisania ich pierwotnych próbek. Starsze węzły mogą
natychmiast otrzymywać nowe trwałe potwierdzenia, ale wymagają aktualizacji
własnego backendu, aby uzyskać atomową lokalną kolejkę wyjściową. Limity bufora
oraz liczniki znanych strat nadal obowiązują; zobacz
[diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj polecenia `omnitron --json node reconcile <node>`, aby sprawdzić zachowane,
zwolnione wpisy metryk. Dodaj flagę `--restore`, jeśli zamierzasz naprawić
wskazaną historię. Strony są ograniczone liczbą wpisów oraz bajtów, utrwalają
epokę i granicę źródła oraz zwracają kursor kluczowy (keyset cursor). Zwykłe
zbieranie danych i replikacja działają dalej niezależnie.

Próbka pasuje wyłącznie wtedy, gdy zgadzają się jej nazwa metryki, aplikacja,
węzeł źródłowy, etykiety, pierwotny znacznik czasu oraz wartość. Przepróbkowane
wykresy nie są dokładnymi próbkami źródłowymi. Ponowne użycie identyfikatora z
inną zawartością kończy transakcję błędem. Brakująca historia jest odtwarzana
przy użyciu tej samej stabilnej tożsamości próbki oraz adaptera PostgreSQL w
Titan co normalnego przyjmowania danych. Przywrócenie starego punktu nie
nadpisuje najnowszej wartości wskaźnika (gauge).

Dziennik `sync_reconciliations` węzła głównego zapisuje nowy dowód `present` lub
`restored`, skrót (hash) ładunku, tożsamość próbki, epokę źródła, pierwotny
wynik z dziennika (ledger), identyfikator potwierdzenia i czas weryfikacji.
Odtworzone próbki, dowody oraz liczniki podsumowujące są zatwierdzane wspólnie.
Pierwotny zapis `sync_ingested` zostaje zachowany: dzisiejsza naprawa nie
dowodzi, że starszy odbiornik zatwierdził dane podczas pierwotnego dostarczenia.

Po stronie źródła dowód musi pasować do wciąż zachowanego, niezmiennego ładunku
i epoki. Jego dziennik, zmniejszenie wartości `unverifiedRows` oraz zwiększenie
`committedRows` są zatwierdzane w jednej transakcji SQLite WAL/FULL.
Potwierdzenie rezerwuje zapis w SQLite przed odczytaniem migawki źródła, dzięki
czemu współbieżne bieżące przyjmowanie danych nie może unieważnić odroczonego
przejścia z odczytu na zapis. Pierwotne wartości `syncOutcome` i `syncedAt`
pozostają bez zmian. Powtórzone strony i utracone odpowiedzi nie mogą dwukrotnie
policzyć ani odtworzyć wpisu. Po błędzie ponów ten sam kursor; nie trzeba
resetować kolejki ani przywracać bazy danych. Inne kategorie, wyczyszczone
ładunki, odrzucone wpisy, sprzeczna zawartość oraz inna epoka nie mogą zostać
certyfikowane tą ścieżką odzyskiwania metryk.

Opcjonalny dziennik ma własną historię migracji `sync_reconciliation_migrations`
chronioną sumami kontrolnymi, wykorzystującą publiczny mechanizm uruchamiania
migracji Omnitron poprzez Titan/Kysera. Dodaje dwie tabele i pozostawia główny
rejestr bez zmian. Przejrzany proces roboczy (worker) zbudowany z tego samego
kodu może uzgodnić starszy węzeł równolegle z działającym demonem, bez zmiany
właściciela aplikacji ani jednostek systemowych (service units). Przypnij (pin) i
zweryfikuj proces roboczy, użyj istniejących natywnych zależności węzła i
najpierw przetestuj ponowne otwarcie jego bazy danych w starszym środowisku
uruchomieniowym. Standardowe CLI korzysta z RPC i nigdy nie instaluje procesu
roboczego niejawnie.

Przywracanie respektuje ustawienie `monitoring.metrics.historyMaxAge`; dane już
zatwierdzone, ale usunięte po zakończeniu okresu retencji, nie są po cichu
wskrzeszane. Dowód dokumentuje dawne zatwierdzenie, a nie bezterminowe
przechowywanie ładunku ani dostępność replik czy kopii zapasowych. Dzienniki
dowodów przechowują skróty i identyfikatory niezależnie od retencji wykresów i
kolejki, bez pełnych ładunków. Dopóki pozostaje jakakolwiek nierozwiązana luka
historyczna lub odnotowana strata, ciągła granica jest konserwatywna i może
pozostać na poprzedniej pozycji. Przesuwa się poza ten obszar niepewności
dopiero wtedy, gdy wszystkie luki zostaną rozstrzygnięte i nie pozostaną żadne
znane straty. CLI oraz Console odróżniają liczby zweryfikowanych/odtworzonych
wpisów od nierozwiązanej historii; nieczytelny dziennik dowodów pozostaje jawnym
błędem diagnostycznym.

### Historia przed potwierdzeniami dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają oryginalnego trwałego dowodu dostarczenia. Zwykłe
polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny
audyt zachowanej historii pozwala ustalić, co istnieje obecnie, bez przepisywania
pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj poniższą kolejność:

1. Zachowaj spójne migawki SQLite na węzłach źródłowych, zanim retencja kolejki
   usunie kolejne dowody. Zinwentaryzuj starsze migawki i kopie zapasowe PostgreSQL;
   wyklucz bazy walidacyjne oraz syntetyczne rekordy testów dymnych.
2. Zweryfikuj pokrywające się tożsamości źródeł względem ich pełnej zawartości.
   Połącz powtarzające się migawki według pierwotnego numeru sekwencji bufora lub
   UUID logu. Zapisz hashe plików źródłowych, dokładne zakresy czasu, liczby wierszy
   oraz wszelkie brakujące zakresy sekwencji.
3. Porównaj ograniczone strony z miejscem docelowym. Metryka musi zgadzać się pod
   względem pierwotnej nazwy, wartości, znacznika czasu i znormalizowanych etykiet.
   Ponownie próbkowany wskaźnik typu gauge nie jest oryginalnym pomiarem. Starsze
   logi SQLite zachowywały milisekundy zamiast przesyłanej sekwencji mikrosekundowej:
   porównuj je z zachowaną precyzją, uwzględniając wszystkie pola ustrukturyzowane
   oraz liczbę identycznych rekordów.
4. Przywracaj wyłącznie brakujące, kwalifikujące się rekordy. `reconcileHistoryPage`
   korzysta z adaptera transakcji PostgreSQL frameworka Titan; ładunki, dowody stron
   oraz liczniki postępu są zatwierdzane razem przy trwałych ustawieniach PostgreSQL.
   W poddanym przeglądowi workerze konserwacyjnym jawnie określ uwierzytelniony
   transport, natywne środowisko uruchomieniowe oraz budżety pamięci i rozmiaru stron.
   Demon nigdy nie instaluje ani nie uruchamia go niejawnie.
5. Po odzyskaniu powtórz porównanie zawartości w trybie tylko do odczytu. Zachowaj
   migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy i ograniczenia
   precyzji.

Surowe pliki mogą dostarczyć dodatkowych zdarzeń nieobecnych w migawkach bazy danych.
Zachowaj oryginalne pliki na ich hoście, w tym ustalony zakres bajtów dla aktywnych
plików. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu oraz
jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość
ustrukturyzowaną, jak i czas oraz komunikat istniejącego zdarzenia: niezgodność
metadanych stanowi jawny nierozwiązany przypadek, a nie zgodę na dodanie duplikatu
lub nadpisanie starego wiersza. Linie bez daty oraz niekompletne rekordy wielowierszowe
pozostaw w archiwum; liczba linii fizycznych nie jest liczbą utraconych zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie na podstawie dodatkowych
dowodów tożsamości. Na przykład dwa sąsiednie rekordy cyklu życia mogą zawierać różne
wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne linie, ich hashe
oraz wszystkie zapisane pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama
inna wartość metadanych nie rozstrzyga, czy zdarzenia brakuje, czy też to samo zdarzenie
zostało przekształcone.

Zapisz poddane przeglądowi odzyskiwanie jako nowy `HistoryManifest` z polem
`resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`),
`evidenceDigest` oraz zwięzłym `explanation`. Odwołanie musi pasować do już
zweryfikowanego źródła na tym samym węźle i w tej samej kategorii, ze znaną dodatnią
liczbą brakujących rekordów w luce równą oczekiwanej liczbie rekordów nowego źródła.
Pierwotny manifest i dowody stron pozostają niezmienione. Nieznane liczności, zmienione
odciski cyfrowe, konkurencyjne odzyskiwania oraz wygasłe rekordy nie mogą zamknąć luki.
Dopiero końcowa transakcja zawierająca każdy oczekiwany wiersz oraz poprawny łańcuch
hashów udostępnia osobny dowód odzyskiwania. Są to poddane przeglądowi operacje
konserwacyjne, a nie nowe RPC przyjmujące dowolne flagi rozstrzygania.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp; tabela
`sync_history_pages` przechowuje uporządkowane hashe stron oraz wyniki zatwierdzeń.
Ich osobna historia migracji zabezpieczona sumami kontrolnymi korzysta z mechanizmu
uruchamiającego Omnitron/Titan/Kysera. Strony tworzą łańcuch hashów, którego końcowy
skrót oraz łączna liczba wierszy muszą zgadzać się z manifestem źródłowym. W razie
utraconej odpowiedzi można powtórzyć tę samą stronę; zmienione dane, przerwany łańcuch
lub sprzeczna tożsamość powodują niepowodzenie transakcji. Częściowy import pozostaje
jawnie oznaczony jako częściowy. Normalne przyjmowanie danych, bieżące wskaźniki typu
gauge, liczniki źródeł i własność aplikacji pozostają nienaruszone.

Pokrycie możesz sprawdzić poleceniem `omnitron node check <node>` lub rozwijając
sekcję **Historia przed potwierdzeniami · pokrycie i luki** w diagnostyce węzła
w Console. Oba widoki odczytują ten sam obiekt DTO `history`: zakresy czasu źródła,
sprawdzone/oczekiwane wiersze, liczbę obecnych/przywróconych rekordów, czas
weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka
wyświetla swoje wyjaśnienie, czas weryfikacji oraz osobny identyfikator źródła w polu
`resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródłowy nie
poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje
nieznana; pusta kolejka nie może zamienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk
odrzuca punkty wykraczające poza ich horyzont historyczny. Brakujące logi spoza
wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych
archiwach źródłowych; nie są wstawiane ponownie tylko po to, aby zaraz zostały usunięte.
Dowody zatwierdzenia opisują stan audytu w konkretnym momencie, a nie trwałe
przechowywanie każdego ładunku. Kopie zapasowe bazy danych mogą niezależnie potwierdzać
istniejące UUID logów oraz ich pełną zawartość bez tworzenia drugiej kopii w tabeli
bieżącej.

### Powtarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator odrzuca każdą zmianę w tym pliku blokady przed opublikowaniem katalogu kandydata. Starsze pakiety bez pliku blokady zachowują dotychczasową ścieżkę instalacji, ale wersje ich zależności przechodnich nie są zamrożone. Przygotowując powtarzalne wdrożenie w całej flocie, dołącz i zweryfikuj plik blokady.

Instalacja i aktywacja są rozdzielone. Instalacja weryfikuje hash archiwum, instaluje pakiet w świeżym katalogu równorzędnym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej kompletne potwierdzenie instalacji. Nie naprawia to działającego wydania w miejscu. Natywne zależności muszą zostać zbudowane i przetestowane pod kątem docelowego systemu operacyjnego, architektury i środowiska uruchomieniowego Node; zamrożone środowisko uruchomieniowe dla macOS nie jest pakietem dla systemu Linux.

Demon, który nadal jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu podczas pełnej aktualizacji węzła. Najpierw utrwal dokładny wykaz uruchomionych i zatrzymanych aplikacji, politykę uruchamiania projektów, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, albo dostarczyć odwracalny kontrakt powiązania z frameworkiem. Przed rozpoczęciem prac konserwacyjnych zweryfikuj na izolowanych kopiach zarówno powiązanie z wersją kandydującą, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zachowaj wydania aplikacji, poświadczenia i dane; nigdy nie przywracaj starej bazy replikacji, nadpisując wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje dyskowe deklaracje uruchamiania (bootstrap) wcześniej działających aplikacji za pomocą izolowanego czytnika wersji kandydującej, obsługującego pliku wykonywalnego Node, argumentów preload, katalogu roboczego i prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie powiązana; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w wykazie ani w potwierdzeniach odzyskiwania. Identyczne ścieżki bootstrap są sprawdzane raz, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami powiązań i kondycji. Łączny limit czasu odczytu wynosi dwie minuty. W ten sposób weryfikowany jest loader względem bieżących powiązań aplikacji; nie zastępuje to testowania powiązań wersji kandydującej na izolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem izolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej pełny fizyczny graf zależności npm, a także hashe pakietów i natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node ma wbudowany moduł o tej samej nazwie; manifest podstawiający moduł wbudowany może przejść weryfikację hashów, ale zakończyć się błędem przy imporcie takim jak `process/`. Przechowuj weryfikator każdej rejestracji oraz migawkę zależności wraz z jej artefaktami i odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję każdej wcześniej uruchomionej aplikacji, uwierzytelnianie RPC oraz postęp replikacji. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po osobno przygotowanym przejściu na rezydentnego właściciela; zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł master i pozostałe węzły niezależnie. Nowe węzły master dołączają
wersjonowane potwierdzenie z polami `committedIds` i `discardedIds`; starsze węzły
ignorują dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia, zapisując je
jako niezweryfikowane. Worker, który wyłącznie wypycha dane do niestandardowego
odbiorcy, musi obsługiwać uwierzytelnione pobieranie (pull) przed aktualizacją swojego
kontrolera. Przed przejściem do kolejnego etapu wdrożenia sprawdź aktualny status sieci
mesh oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają bez zmian podczas migracji SQLite. Nowo
dopisywane wpisy używają w przesyle trwałej, losowej epoki bufora oraz numeru sekwencji.
Nowa lokalna baza danych nie może więc kolidować z identyfikatorami poprzedniej bazy
w rejestrze węzła master. Potwierdzenie z innej epoki jest odrzucane. Przywrócenie
migawki bazy danych nie jest równoważne utworzeniu nowej bazy: przywracaj cały jej stan
razem i skoordynuj ponowne odtworzenie wpisów z węzłem master. Nie kopiuj tabel ani nie
resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron,
opartego na Titan i Kysera. Zmiany schematu i historia migracji są zatwierdzane razem.
Migracja jest addytywna i nie ma destrukcyjnego automatycznego wycofywania. Starsze
węzły master mogą potwierdzać partie z nowych węzłów, ale ich potwierdzenia pozostają
niezweryfikowane. Gdy węzeł zacznie wysyłać identyfikatory kwalifikowane epoką,
obniżenie wersji jego pliku binarnego wymaga jawnego planu zgodności: starszy producent
wróciłby do identyfikatorów numerycznych i mógłby ponownie wysłać oczekujący wpis pod
innym kluczem rejestru. Kontrole zgodności backendu obejmują zarówno rejestr migracji
węzła master, jak i rejestr migracji lokalnego węzła. Migracja węzła master
`014_replication_receipts` oznacza historyczne wyniki jako niezweryfikowane, ponieważ
wcześniejszych odrzuceń nie da się wiarygodnie wywnioskować. Rejestr deduplikacji ma
okno retencji; nie jest nieograniczonym archiwum gwarancji exactly-once.

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host Linux może odebrać kwalifikowanego operatora oraz plan
hosta, podczas gdy jego bieżące usługi nadal działają. Dostarczanie i aktywację
należy traktować jako osobne zatwierdzenia. Korzystaj z konta administratora
i zachowuj oryginalne identyfikatory skrzynek odbiorczych, skróty manifestów
oraz przeglądy dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Polecenie odczytuje rekord kontrolera bez nawiązywania kontaktu z węzłem. |
| Przyjęcie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogowy oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | Operacja `review` zwraca skrót. Operacje `install` i `inspect` wymagają tego skrótu oraz oryginalnego manifestu. Instalacja nie zmienia wyboru środowiska uruchomieniowego. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka odbiorcza i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z operacji `review`. Użyj go dla `operator` lub `plan`, a także później dla `inbox-status` lub `inspect`. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu**, jej manifestu, przeglądu odbiorcy oraz natywnej rewizji wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczbę aplikacji i kontenerów. |

Powyżej podano nazwy poleceń. Aby sprawdzić wymagane dane wejściowe, użyj opcji
`--help` w przypiętym CLI. Tylko operacja `apply` przejścia może zażądać
przejrzanego przełączenia. Zarówno `apply`, jak i `recover` wymagają
oryginalnego skrótu przygotowania w parametrze `--review`, oprócz skrótu
odbiorcy w parametrze `--recipient-review`.

**Jeśli odpowiedź zaginie**, zachowaj tę samą skrzynkę odbiorczą. W przypadku
instalacji odbiornika użyj `receiver inspect`. Dla pasywnego dostarczania
porównaj `delivery inbox-status` z `delivery inspect`. W przypadku przejścia
sprawdź oryginalne potwierdzenia instancji i operatora, zanim rozważysz
odzyskiwanie. Wysłanie kolejnego żądania zastosowania może przerwać
przełączenie, które jest już w toku.

### Gdzie host przejmuje obsługę {#linux-host-operations}

Po stronie odbiorcy polecenie `omnitron service system-delivery` sprawdza
zarejestrowany punkt końcowy, konto oraz fizyczną instancję przed odebraniem
plików. Polecenie `omnitron service system-transition` nadzoruje przejrzane
przejście pary jednostek systemd. Uzgadnianie po stronie hosta może sprawdzić
przerwaną operację. Rozruch w przód po zewnętrznej wymianie wymaga osobnego
skrótu `review-forward`. `omnitron service system-transition-worker` to ukryty
proces roboczy uruchamiany przez mechanizm przejścia. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hostów dla wersji 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md),
aby zapoznać się z danymi wejściowymi kwalifikacji, warunkami przyjęcia oraz
procedurami odzyskiwania.

## Wzorce wieloregionowe {#multi-region-patterns}

Używaj osobnego identyfikatora klastra oraz osobnej bazy danych autorytetu dla
każdego niezależnego regionu. Pojedyncza płaszczyzna sterowania obejmująca
wiele regionów wymaga, aby każdy uczestnik mógł dotrzeć do tej samej głównej
bazy danych z prawem zapisu w ramach budżetu swojej dzierżawy. Niezależnie
administrowane węzły mogą korzystać z inwentarza floty i replikacji bez
dołączania do klastra.

## Utrata łączności i przełączanie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczny autorytet, gdy odnowienie nie powiedzie
się lub upłynie lokalny termin ważności. Proces roboczy, który nie może
odczytać autorytatywnej głównej bazy danych, odrzuca nowy efekt zatrzymania.
Replika zapasowa z możliwością odczytu nie może autoryzować zatrzymania. Po
odzyskaniu bazy danych porównaj przywróconą historię dzierżaw z epokami
zaakceptowanymi przez odbiorców. Starsza epoka lub sprzeczna inkarnacja w tej
samej epoce wymaga uzgodnienia. Zachowaj dotychczasowych właścicieli aplikacji
i sprawdź potwierdzenia węzła przed ponowieniem częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdź stan klastra | `omnitron cluster status` |
| Zrzeknij się bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Zarejestruj węzeł | `omnitron node add --name N --host H ...` |
| Sprawdź wszystkie węzły | `omnitron node check` |
| Opróżnij węzeł | `omnitron --json`, następnie `OmnitronFleet.drainNode` (brak jeszcze skrótu CLI) |
| Łączność dla pojedynczego węzła | `omnitron node check <id>` |
| Ćwiczenie dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgodnij metryki procesów roboczych | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszego efektu.**
  Wymagaj bieżącej epoki na poziomie transakcji bazodanowej lub zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.**
  Wszyscy kandydaci muszą korzystać z jednego autorytetu z prawem zapisu,
  którego odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania równorzędnego z dzierżawami PostgreSQL.**
  Przeprowadź wszystkich włączonych uczestników przez przejrzany plan przejścia,
  zanim dopuścisz skoordynowane zadania.
- **Usuwanie wygasłych wierszy dzierżaw.** Powoduje to zresetowanie epok
  ochronnych (fencing); zwalniaj własność bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokady.** Skonfiguruj skończone
  limity czasu pozyskania połączenia z puli; operacje dzierżawy ograniczają już
  czas wykonywania zapytań SQL oraz oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskich opóźnieniach.** Jest to
  replikacja wsadowa z nominalnym 15-sekundowym cyklem pobierania z węzła
  głównego. Do koordynacji między demonami w czasie rzeczywistym używaj
  bezpośredniego RPC do odpowiedniej usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle podrzędnym z oczekiwaniem propagacji zmian.**
  Węzły podrzędne pobierają konfigurację z węzła głównego. Ręczne zmiany
  zostaną nadpisane podczas kolejnej synchronizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce klastra w systemie
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
