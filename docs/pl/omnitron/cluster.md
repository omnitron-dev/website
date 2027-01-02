---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster + Flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu, operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Klaster + flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, koordynują je dwa
podsystemy: **klaster** (wybór lidera, spójność płaszczyzny sterowania)
oraz **flota** (inwentarz węzłów, zapytania międzywęzłowe).

Ta strona opisuje oba podsystemy. Operatorzy pojedynczych węzłów mogą ją
pominąć — żaden z nich nie działa bez ustawienia `cluster.enabled: true`
ani bez zarejestrowanych węzłów floty.

Zweryfikowano względem `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do terminologii właściciela, guardiana,
topologii węzłów oraz Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ------- | --------- | -------------------- |
| Klaster | Lider / obserwator w małym zbiorze demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe na flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Wsadowa replikacja między demonami | `OmnitronSync` |

Demon w roli `role: master` stanowi płaszczyznę sterowania. Demon w roli
`role: slave` działa autonomicznie i synchronizuje się z powrotem do
mastera przez `OmnitronSync`. Opcjonalna koordynacja klastra obserwuje
bieżącego posiadacza dzierżawy bazodanowej przez `OmnitronCluster`; nie
przenosi ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Zastosowanie |
| ------------ | ------------ |
| Pojedyncza maszyna, brak potrzeby HA | Żadne — domyślne `role: master`, bez klastra |
| Wiele maszyn, brak koncepcji lidera (każdy demon niezależny) | Flota — rejestracja węzłów, odpytywanie między nimi |
| Wiele kontrolerów wymagających współdzielonej obserwacji autorytetu | Opcjonalna koordynacja dzierżawą w PostgreSQL; efekty zewnętrzne nadal wymagają ogrodzenia po stronie odbiorcy |
| Wiele regionów z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym masterem | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z autorytetem PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w
`titan_database_leases` zapisuje tożsamość kontrolera, świeżą inkarnację dla
każdego czasu życia procesu, trwałą dziesiętną epokę oraz czas wygaśnięcia
mierzony przez PostgreSQL. Migracja `016_cluster_lease` tworzy tę tabelę za
pośrednictwem fasady migracji Omnitron. Dostawca nie tworzy tabel podczas
uruchamiania.

Zastępuje to dawną implementację wyboru między równorzędnymi węzłami.
`requestVote` i `leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący
nie może ogłosić się liderem, zmienić kadencji ani stłumić wyborów. Wszystkie
pozostałe metody RPC klastra wymagają uwierzytelnionego autorytetu.

Pozyskanie i odnowienie są zatwierdzane synchronicznie. Kandydaci serializują
się na tym samym wierszu bazy danych; zwolnienie dzierżawy zachowuje epokę
zamiast ją usuwać. Nowy właściciel otrzymuje wyższą epokę. Wygasłe nadanie
nie może zostać odnowione, a stary właściciel nie może zwolnić dzierżawy
swojego następcy. Łańcuchy dziesiętne zachowują epoki przekraczające bezpieczny
zakres liczb całkowitych w JavaScript.

PostgreSQL zapewnia [wstawianie świadome konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy kandydaci muszą używać tej samej zapisywalnej bazy danych. Jej polityka
odzyskiwania/przełączania awaryjnego musi zachowywać zatwierdzone epoki. Jest to
koordynacja oparta na bazie danych, a nie niezależne kworum Raft ani
replikowany dziennik poleceń Omnitron.

### Ogrodzenie autorytetu i efektów {#authority-and-effect-fencing}

Worker przyjmuje zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu
podpisu Ed25519 kontrolera i odczytaniu bieżącej dzierżawy na zapisywalnym
serwerze głównym PostgreSQL. Podpisany plan wiąże zarejestrowany klaster
i węzeł, źródłowy projekt i stos, rewizję właściciela, generacje aplikacji,
niezmienne identyfikatory kontenerów oraz czas wygaśnięcia. Worker zapamiętuje
najwyższą zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza
autorytet pomiędzy zatrzymaniem aplikacji, wycofaniem infrastruktury i usunięciem
kontenerów. Utrata dzierżawy może pozostawić częściowe zatrzymanie. Sprawdź
wynik dla każdego węzła i uzyskaj świeży plan od bieżącego lidera przed
kontynuowaniem. Prace przyjęte przed przekazaniem mogą się zakończyć.
Nieosiągalny węzeł pozostaje niepotwierdzony.

Użyj `PostgresLeaseStore.withLease` dla efektów w ramach tej samej transakcji
PostgreSQL. Protokół odbiorcy obsługuje `stack.stop` i `stack.resume-installed`.
Odzyskiwanie wiąże ostatnie zatrzymanie węzła, generacje aplikacji, zachowane
wydanie, konfigurację uruchomienia oraz rozmieszczenie z nową podpisaną operacją.
Każdy węzeł sprawdza aktywną dzierżawę przed otwarciem swojego właściciela oraz
przed wysłaniem każdego uruchomienia. Uruchomienie już przyjęte może zakończyć
się mimo przekazania przywództwa. Późniejsze uruchomienia wymagają bieżącego
autorytetu. Plan odzyskiwania ma pięciominutowe okno przyjęcia. Nowe wdrożenia
i udostępnianie infrastruktury wymagają oddzielnych adapterów odbiorcy. Zobacz
[Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).
Przełączanie awaryjne ze stanem dodatkowo wymaga ogrodzenia wymuszanego przez
usługę danych. Zobacz [bramki dostarczania](./release-readiness.md).

Kontroler ogranicza lokalną świeżość już **przed** wysłaniem żądania do bazy
danych, używając czasu monotonicznego oraz strażnika wygaśnięcia zegara
ściennego na wypadek uśpienia hosta (oraz sprawdzając
`NodeLease.authorizeRenewal` przed przedłużeniem dzierżawy). Opóźniona
odpowiedź nie może rozpocząć nowego pełnego czasu życia. Awaria bazy danych,
utracone odnowienie lub wygasłe potwierdzenie czynią kontroler obserwatorem.
Oczekujące żądania nie mogą go przywrócić po zamknięciu ani po ustąpieniu
zleconym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` na współdzielonej bazie danych
autorytetu. Skonfiguruj środowisko usługi demona za pomocą
`OMNITRON_CLUSTER_DATABASE_URL`. Nadaj kontrolerom uprawnienia `SELECT`,
`INSERT` oraz `UPDATE` w tabeli `titan_database_leases`. Workery wymagają
wyłącznie `SELECT`. Zdalne połączenia wymagają `sslmode=verify-full`. Użyj
polityki przełączania awaryjnego bazy danych, która zachowuje potwierdzone
zapisy dzierżaw.

Ustaw następujące pola w prywatnym pliku `$OMNITRON_HOME/config.json` instancji.
Użyj tego samego identyfikatora klastra dla wszystkich uczestników oraz
unikalnego, stabilnego identyfikatora odbiorcy dla każdej instalacji. Przypnij
pasujące `nodeId` każdego celu w jego topologii stosu. Adres węzła może
zmieniać się niezależnie od tożsamości, która zaakceptowała alokację.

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
interwały heartbeat. Kontrolery potrzebują również lokalnej tożsamości floty
do wyboru lidera. Trwała rejestracja workera odrzuca brakującą konfigurację
lub inną tożsamość przy restarcie. Zwykłe floty z pojedynczym kontrolerem mogą
używać domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Autoryzacja | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna autorytetu, epoka, obserwowany lider i świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie tej epoki i odczekanie jednego interwału dzierżawy przed ponownym konkurowaniem |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler ma obecnie potwierdzone świeże nadanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'`
oraz operacje odbiorcy obsługiwane przez ten backend w `fencedOperations`.
W automatyzacji użyj `omnitron --json cluster status`. `participant` rozróżnia
kontroler, zarejestrowanego workera oraz samodzielnego demona. Workery raportują
swoją zarejestrowaną tożsamość. Starszy równorzędny węzeł bez usługi
diagnostycznej daje nieznane uczestnictwo i niezerowy kod wyjścia CLI. Kontrola
wstępna odzyskiwania sprawdza osobno uprawnienia właściciela procesu oraz
zachowane dowody.
`term` to dziesiętny łańcuch epoki lub `null`, gdy nie zaobserwowano żadnego
autorytetu. Wygasła obserwacja nie ma `leaderId`. Dawne pole `votedFor`
zostało usunięte. CLI raportuje ten sam autorytet i te same przyczyny, które są
zwracane do diagnostyki węzłów w Console.

Jeśli zwolnienie dzierżawy nie może zostać potwierdzone, ustąpienie raportuje
błąd; lokalny kontroler pozostaje zdegradowany, a dzierżawa bazodanowa wygasa
normalnie. Nigdy nie twierdzi, że inny kontroler już przejął rolę. Zamknięcie
procesu również unieważnia oczekujące wyniki pozyskania lub odnowienia przed
zwolnieniem autorytetu.

### Granica aktualizacji {#upgrade-boundary}

Przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt
wycofania przed zastąpieniem backendu. Istniejące procesy master/slave nie
wymagają włączonej koordynacji klastra. Nie mieszaj kontrolerów ze starszym
wyborem między równorzędnymi węzłami z kontrolerami dzierżawy we włączonej
płaszczyźnie sterowania: wyłącz starszy wybór na wszystkich jego uczestnikach
przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana nie przenosi
uruchomionych obciążeń ani nie dowodzi bezpieczeństwa przełączania awaryjnego
ze stanem.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy mechanizm śledzenia skrótów konfiguracji, gdy uruchomienie klastra
na kontrolerze zakończy się pomyślnie. Mechanizm ten udostępnia funkcje
pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja plików
ekosystemu między kontrolerami nie jest podpięta pod start demona. Udostępniaj
sprawdzone deklaracje na każdym kontrolerze niezależnie.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Odrębna od klastrów. Flota to dowolny zbiór zarejestrowanych węzłów; nie
potrzebują one wyboru lidera.

| Metoda | Autoryzacja | Efekt |
| ------ | ----------- | ----- |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według id |
| `getSummary()` | viewer | Zagregowany stan zdrowia, liczby |
| `registerNode(registration)` | operator | Dodaj węzeł do floty |
| `removeNode({nodeId})` | operator | Usuń |
| `setRole({nodeId, role})` | operator | Awansuj / degraduj |
| `drainNode({nodeId})` | operator | Nałóż blokadę rozmieszczania na punkt końcowy (`{ success, drainRevision }`); uruchomione procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | operator | Zdejmij blokadę rozmieszczania, gdy heartbeat węzła jest świeży (`<= 30s`) i `drainRevision` się zgadza |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Zdejmij blokadę rozmieszczania na węźle offline i oznacz go jako offline |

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

`FleetSummary` raportuje również `drainingNodes` obok liczników online/offline.
Opróżnianie (draining) nakłada wstrzymanie przyjęć na ten konkretny punkt
końcowy (`host` bez rozróżniania wielkości liter + `port`), dzięki czemu nowe
rozmieszczenia go pomijają, podczas gdy uruchomione obciążenia pozostają
aktywne do momentu jawnej migracji lub zatrzymania.

### Żywotność floty {#fleet-liveness}

Harmonogram mastera aktualizuje własny zarejestrowany wiersz w skonfigurowanym
interwale kontroli stanu. Zdalny stan zdrowia i łączność pochodzą z kontroli
wykonywanych wobec zarejestrowanych węzłów oraz uwierzytelnionych obserwacji
siatki. Wywołujący nie może zaktualizować żywotności dowolnego węzła poprzez
podanie jego ID.

Próg wykrywania trybu offline we flocie jest sterowany przez
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje rejestr na żywo; `OmnitronNodes` przechowuje
**zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH, historię
stanu). Ich zakresy częściowo się pokrywają, ale służą różnym celom.

Kluczowe kategorie metod:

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca historyczny stan
pogrupowany w przedziały czasowe. Aplikacja webowa używa tego do
zielonych/żółtych/czerwonych pasków dostępności.

| Parametr | Domyślnie (metoda RPC) |
| -------- | ---------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako ułamek
`0.0–1.0`. (Worker monitora stanu demona utrzymuje dłuższe okno
retencji — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — ale regulują one przechowywanie kontroli, a nie domyślne
oknowanie tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły slave lokalnie zbierają metryki, logi, ślady i zdarzenia alertów. Master pobiera partie danych przez uwierzytelnione połączenie Netron co 15 sekund, przyjmuje je, a następnie potwierdza zaakceptowane, zduplikowane lub jawnie odrzucone identyfikatory. Wpisy zakończone błędem pozostają oczekujące.

| Metoda | Działanie |
| ------ | ------ |
| `drainBuffer({limit?})` | Po stronie węzła slave: pobierz oczekujące dane bez czekania na cykliczną synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwolnij identyfikatory i zapisz ich wynik: zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzony rozmiar w bajtach i wiek kolejki, trwała historia potwierdzeń, ciągły postęp oraz odnotowane straty |

W przypadku zachowanej historii użyj `readUnverifiedMetrics` i `acknowledgeReconciliation` poprzez [uzgadnianie po stronie kontrolera](#reconcile-historical-metric-receipts). Metody przeznaczone wyłącznie do komunikacji między maszynami, `issueAlertDrill` i `inspectAlertDrill`, obsługują stronę workera w [teście dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

Dla zarejestrowanych węzłów kontroler zawsze otwiera tunel SSH Xec do demona i przekazuje swój token bearer wyłącznie do numerycznego nasłuchu na interfejsie loopback. Sam osiągalny publiczny port TCP pozwala jedynie na sondę żywotności (liveness probe). Wbudowany dialer sieci mesh wystawia pięciominutowe poświadczenie `service_role` dla każdego węzła. Odnawia je na tym samym peerze Netron na 30 sekund przed wygaśnięciem, łącząc równoległe wywołania oraz odczyty heartbeat. Tunel SSH i trwające operacje pozostają aktywne. Węzeł niezależnie weryfikuje podpisaną tożsamość oraz jej czas wygaśnięcia przy każdym wywołaniu.

Odnowienie poświadczeń ma dziesięciosekundowy limit czasu. Niepowodzenie wstrzymuje wysłanie oczekującej operacji i nawiązuje ponowne połączenie ze świeżym poświadczeniem; nie powoduje natomiast powtórzenia mutacji aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, podczas gdy przekroczenie czasu transportu nie oznacza, że sekret jest błędny. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError` bez ujawniania samego materiału poświadczeń. CLI oraz Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Podczas wprowadzania wygasania tokenów na poziomie pojedynczego wywołania zaktualizuj węzeł master przed pozostałymi węzłami: starsze mastery nie potrafią odnowić tożsamości dopuszczonego peera. Niestandardowy dialer może udostępniać `refreshCredential` i `expiresAt`; poświadczenia nieodnawialne wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może sprawdzić żywotność, ale nie może wykonywać replikacji.

Uwierzytelnianie w sieci mesh wymaga od zdalnego demona potwierdzenia podmiotu `service_role` ze skończonym czasem ważności. Ping potwierdza jedynie osiągalność. Odczyt wersji wydania na potrzeby dopuszczenia, odpytywanie kolejki wychodzącej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego peera. Wiele zarejestrowanych identyfikatorów węzłów wskazujących ten sam adres demona powoduje, że adres ten pozostaje niedostępny do sterowania, dopóki rejestracja nie stanie się jednoznaczna.

Wdrożenia stosów wykorzystują ten sam zarejestrowany host demona, port i opcjonalny identyfikator węzła co sieć mesh. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie przed wysłaniem połączenia SSH.

W przypadku inicjowania połączenia SSH porównaj zaobserwowany odcisk klucza hosta z niezależnie zweryfikowaną kopią przed jego zatwierdzeniem. Automatyzacja używa zarejestrowanego przypięcia (pin) dla dokładnego hosta, portu SSH i użytkownika. Bez przypięcia Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` konta kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim będzie mogła otrzymać poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Zaprojektowana z myślą o replikacji **spójnej ostatecznie** (eventually consistent):
- Węzły slave buforują włączone kategorie danych w lokalnym SQLite WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może wymusić usunięcie najstarszych niedostarczonych wpisów; takie straty są odnotowywane.
- Pobieranie przez mastera wznawia się po uwierzytelnionym ponownym połączeniu; nieudane wpisy pozostają w buforze.
- Ponawianie połączenia wykorzystuje wykładniczy backoff; procesy aplikacji działają dalej niezależnie.
- Partie idempotentne — bezpieczne do ponawiania.
- Rozwiązywanie konfliktów: w przypadku konfiguracji wygrywa znacznik czasu mastera; dane z węzłów slave działają w trybie tylko do dopisywania (append-only).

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

Jeśli master jest offline, aplikacje na węzłach slave działają dalej niezależnie. Replikacja przechowuje dane aż do skonfigurowanego limitu bufora. Gdy master wraca do trybu online, oczekujące dane są opróżniane w kolejnych cyklach; status zachowuje również dowody ewentualnych strat.

### Oddzielny odczyt połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` oraz widok szczegółów węzła w Console stosują tę samą interpretację za pośrednictwem bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/omnitron/sync-reading`:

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

Połączony kanał RPC potwierdza osiągalność, a nie replikację. Aby master zaraportował postęp, wymagany jest świeży status. Pusta kolejka jest opróżniona; niedawne potwierdzenie przy młodej kolejce oznacza, że synchronizacja nadąża na bieżąco. Stare oczekujące dane oznaczają nadrabianie zaległości, a kolejka bez niedawnego potwierdzenia oznacza opóźnienie. Czasy trwania są mierzone na węźle źródłowym, dzięki czemu rozbieżność zegarów hostów nie generuje pozornych opóźnień.

Nowe węzły raportują dokładną liczbę bajtów ładunku UTF-8. `bufferSize` obejmuje oczekujące ładunki; `retainedBufferSize` uwzględnia dodatkowo zwolnione wpisy oczekujące na wygaśnięcie retencji. Żadna z tych wartości nie odzwierciedla rozmiaru plików SQLite, jego indeksów ani dziennika WAL w systemie plików. Singleton utrzymywany przez wyzwalacze transakcyjne wraz z wyszukiwaniem po indeksach dostarcza status bez skanowania całej kolejki przy każdym odpytaniu. Starsze schematy korzystają z wymierzonego mechanizmu zapasowego.

Opcjonalny obiekt `evidence` przetrwa wymianę demona oraz standardową retencję:

| Pole | Znaczenie |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; dla wcześniejszych danych nie przyjmuje się żadnych gwarancji |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągła sekwencja, która nie jest już oczekująca; może obejmować odrzucenia lub usunięcia z powodu limitu |
| `committedThrough` | Ciągłe, trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone przez początkowy zapis w bazie danych lub późniejsze uzgodnienie powiązane z ładunkiem |
| `discardedRows` | Trwale odrzucone wpisy zwolnione po odnotowaniu odmowy |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu dla ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Utrwalone znaczniki czasu dla potwierdzonych zapisów i znanych strat |
| `reconciliation` | Późniejsze `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje tę zarejestrowaną epokę od `firstTrackedId`. Starsze zbuforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiornik powstał przed wprowadzeniem rozliczania potwierdzeń. Brak tej wartości nie dowodzi ani trwałości zapisu, ani utraty; znajdują się one poza tą granicą uzgadniania i nie są po cichu certyfikowane.

Te pola sekwencyjne są ciągami znaków, co zachowuje precyzję liczb całkowitych. Granica przed pierwszym śledzonym wpisem oznacza, że nie udowodniono jeszcze żadnego ciągłego potwierdzenia. Liczniki odnoszą się do wskazanej epoki śledzenia. Straty pozostają widoczne nawet wtedy, gdy kolejka stanie się pusta; restart ani przebieg retencji nie mogą ich wymazać.

Master utrwala wynik każdego potwierdzenia w tej samej transakcji co jego dane. Utracona odpowiedź i powtórzona partia zachowują ten wynik: wcześniejsze odrzucenie nigdy nie staje się zatwierdzonym duplikatem. Jeśli zapisanie odrzucenia nie powiedzie się, źródło utrzymuje ten wpis jako oczekujący. Począwszy od migracji `015_persistent_metrics`, metryki są zapisywane przez adapter PostgreSQL z Titan w tej samej transakcji. Udane potwierdzenia dowodzą zatem, że zarówno ładunek, jak i jego wpis w rejestrze zostały zatwierdzone. Pierwotny znacznik czasu pomiaru oraz uwierzytelniony węzeł źródłowy zostają zachowane.

Na zaktualizowanych demonach slave adapter SQLite z Titan zapisuje historię wykresów oraz kolejkę wychodzącą replikacji (outbox) w jednej transakcji. Nieudany zapis do outboxa wycofuje obie operacje; ponowienia z tymi samymi identyfikatorami próbek nie kolejkują duplikatów. Zastępuje to znacznik odpytywania (watermark), który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa niedostarczonych wpisów z kolejki outbox.

Historyczne `unverifiedRows` nie są automatycznie promowane przez aktualizację. Starszy odbiornik w pamięci mógł otrzymać wartości bez trwałego zapisania ich oryginalnych próbek. Starsze węzły mogą od razu otrzymywać nowe trwałe potwierdzenia, ale wymagają własnej aktualizacji backendu, aby zyskać atomowy lokalny outbox. Limity bufora oraz liczniki znanych strat nadal obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj `omnitron --json node reconcile <node>`, aby sprawdzić zachowane, zwolnione wpisy metryk. Dodaj `--restore`, gdy zamierzonym celem jest naprawa zidentyfikowanej historii. Strony są ograniczone liczbą wpisów i bajtów, utrwalają epokę/granicę źródła i zwracają kursor keyset. Standardowe zbieranie danych i replikacja działają dalej niezależnie.

Próbka jest uznawana za zgodną tylko wtedy, gdy zgadzają się jej nazwa metryki, aplikacja, węzeł źródłowy, etykiety, oryginalny znacznik czasu oraz wartość. Przepróbkowane wykresy nie są dokładnymi próbkami źródłowymi. Ponowne użycie tożsamości z inną zawartością kończy transakcję błędem. Brakująca historia jest odtwarzana przy użyciu tej samej stabilnej tożsamości próbki oraz adaptera PostgreSQL z Titan, co przy standardowym przyjmowaniu danych. Odtworzenie starego punktu nie zastępuje najnowszej wartości wskaźnika (gauge).

Dziennik `sync_reconciliations` na masterze rejestruje nowy dowód `present` lub `restored`, skrót ładunku, tożsamość próbki, epokę źródła, pierwotny wynik w rejestrze, identyfikator potwierdzenia oraz czas weryfikacji. Odtworzone próbki, dowody i liczniki podsumowujące są zatwierdzane razem. Pierwotne stwierdzenie `sync_ingested` jest zachowywane: dzisiejsza naprawa nie dowodzi, że starszy odbiornik utrwalił dane w momencie ich pierwotnego dostarczenia.

Po stronie źródła dowód musi być zgodny z wciąż zachowanym, niezmiennym ładunkiem oraz epoką. Jego dziennik, zmniejszenie `unverifiedRows` oraz zwiększenie `committedRows` są zatwierdzane w jednej transakcji SQLite WAL/FULL. Potwierdzenie rezerwuje blokadę zapisu SQLite przed odczytaniem migawki źródła, dzięki czemu równoległe bieżące przyjmowanie danych nie może unieważnić odroczonego podniesienia trybu odczytu do zapisu. Oryginalne wartości `syncOutcome` i `syncedAt` pozostają niezmienione. Powtórzone strony i utracone odpowiedzi nie mogą zliczyć ani odtworzyć wpisu dwukrotnie. Po błędzie ponów ten sam kursor; reset kolejki ani przywracanie bazy danych nie są wymagane. Inne kategorie, usunięte ładunki, odrzucone wpisy, kolidująca zawartość oraz inna epoka nie mogą zostać certyfikowane tą ścieżką odzyskiwania metryk.

Opcjonalny dziennik ma własną, chronioną sumami kontrolnymi historię `sync_reconciliation_migrations`, korzystającą z publicznego narzędzia do uruchamiania migracji Omnitron za pośrednictwem Titan/Kysera. Dodaje on dwie tabele i pozostawia główny rejestr bez zmian. Zweryfikowany worker zbudowany z tego samego kodu może uzgodnić starszy węzeł równolegle z działającym na nim demonem, bez zmiany własności aplikacji czy jednostek usługowych. Przypnij i zweryfikuj workera, użyj istniejących natywnych zależności węzła i najpierw przetestuj ponowne otwarcie jego bazy danych w starszym środowisku uruchomieniowym. Standardowe CLI korzysta z RPC i nigdy nie instaluje workera niejawnie.

Odtwarzanie respektuje ustawienie `monitoring.metrics.historyMaxAge`; dane już wcześniej zatwierdzone, które zniknęły po retencji, nie są po cichu wskrzeszane. Dowód dokumentuje dawny zapis (commit), a nie bezterminowe przechowywanie ładunków czy dostępność repliki/kopii zapasowej. Dzienniki dowodów przechowują skróty i tożsamości niezależnie od retencji wykresów i kolejki, bez pełnych ładunków. Dopóki pozostaje jakakolwiek nierozwiązana luka historyczna lub odnotowana strata, ciągła granica jest konserwatywna i może pozostać na swoim dotychczasowym poziomie. Przesuwa się poza tę niepewność dopiero wtedy, gdy wszystkie luki zostaną wyjaśnione i nie pozostanie żadna znana strata. CLI oraz Console odróżniają liczniki zweryfikowanych i odtworzonych wpisów od nierozwiązanej historii; nieczytelny dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia sprzed potwierdzeń dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają oryginalnego trwałego dowodu dostarczenia. Zwykłe
polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny
audyt zachowanej historii pozwala ustalić, co istnieje obecnie, bez przepisywania
pierwotnych roszczeń ani cofania tej granicy.

Podczas odzyskiwania starszej historii postępuj w następującej kolejności:

1. Zabezpiecz spójne migawki SQLite na ich węzłach źródłowych, zanim retencja
   kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki i kopie zapasowe
   PostgreSQL; wyklucz bazy walidacyjne oraz syntetyczne rekordy testów dymnych.
2. Zweryfikuj nakładające się tożsamości źródeł względem ich pełnej zawartości.
   Połącz powtarzające się migawki według oryginalnej sekwencji bufora lub UUID logu.
   Zapisz hasze plików źródłowych, dokładne przedziały czasowe, liczby wierszy oraz
   wszelkie brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem miejsca docelowego. Metryka musi być zgodna
   z oryginalną nazwą, wartością, znacznikiem czasu i znormalizowanymi etykietami.
   Przepróbkowany wskaźnik (`gauge`) nie jest oryginalnym pomiarem. Stare logi SQLite
   zachowywały milisekundy zamiast przesyłanej sekwencji mikrosekundowej: porównuj
   z zachowaną precyzją, uwzględniając wszystkie pola strukturalne oraz liczbę
   identycznych rekordów.
4. Przywróć wyłącznie brakujące kwalifikujące się rekordy. `reconcileHistoryPage`
   korzysta z adaptera transakcji PostgreSQL z Titan; ładunki, dowody stron i liczniki
   postępu są zatwierdzane wspólnie przy trwałych ustawieniach PostgreSQL. W poddanym
   przeglądowi workerze utrzymaniowym jawnie określ uwierzytelniony transport, natywne
   środowisko uruchomieniowe oraz budżety pamięci i stron. Demon nigdy nie instaluje
   ani nie uruchamia takiego workera niejawnie.
5. Powtórz porównanie zawartości w trybie tylko do odczytu po zakończeniu odzyskiwania.
   Zachowaj migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy lub
   ograniczenia precyzji.

Surowe pliki mogą dostarczyć dodatkowych zdarzeń nieobecnych w migawkach bazy danych.
Zachowaj oryginalne pliki na ich hoście, w tym ustalony zakres bajtów dla plików
aktywnych. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu
i jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość
strukturalną, jak i czas oraz treść komunikatu istniejącego zdarzenia: niezgodność
metadanych jest jawnym nierozwiązanym przypadkiem, a nie przyzwoleniem na dodanie
duplikatu czy nadpisanie starego wiersza. Zachowaj w archiwum wiersze bez daty oraz
niekompletne rekordy wielowierszowe; liczba fizycznych wierszy nie jest liczbą utraconych
zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie na podstawie dodatkowych dowodów
tożsamości. Na przykład dwa sąsiadujące rekordy cyklu życia mogą wskazywać różne
wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne wiersze, ich hasze
oraz wszystkie zapisane pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama
różna wartość metadanych nie rozstrzyga, czy zdarzenie zaginęło, czy to samo zdarzenie
zostało przekształcone.

Zapisz zweryfikowane odzyskiwanie jako nowy obiekt `HistoryManifest` z polem `resolvesGap`:
`sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`), `evidenceDigest` oraz zwięzłym
`explanation`. Odwołanie musi pasować do już zweryfikowanego źródła na tym samym węźle
i w tej samej kategorii, ze znaną dodatnią liczbą braków równą oczekiwanej liczbie rekordów
nowego źródła. Oryginalny manifest i dowody stron pozostają niezmienione. Nieznane liczebności,
zmienione odciski palców, konkurencyjne operacje odzyskiwania oraz wygasłe rekordy nie mogą
zamknąć luki. Dopiero końcowa transakcja zawierająca każdy oczekiwany wiersz i poprawny
łańcuch haszy ujawnia osobny dowód odzyskania. Są to poddane przeglądowi operacje
utrzymaniowe, a nie nowe RPC przyjmujące dowolne flagi rozstrzygania.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp; tabela
`sync_history_pages` przechowuje uporządkowane hasze stron oraz wyniki zatwierdzeń.
Ich osobna, chroniona sumami kontrolnymi historia migracji korzysta z mechanizmu
uruchamiającego Omnitron/Titan/Kysera. Strony tworzą łańcuch haszy, którego końcowy
skrót oraz łączna liczba wierszy muszą zgadzać się z manifestem źródła. Utracona
odpowiedź pozwala na ponowne odtworzenie tej samej strony; zmienione dane, przerwany
łańcuch lub sprzeczna tożsamość przerywają transakcję niepowodzeniem. Częściowy import
pozostaje jawnie oznaczony jako częściowy. Normalne przyjmowanie danych, bieżące
wskaźniki (`gauge`), liczniki źródeł i własność aplikacji pozostają nienaruszone.

Sprawdź pokrycie poleceniem `omnitron node check <node>` lub rozwiń sekcję **Historia
sprzed potwierdzeń · pokrycie i luki** w diagnostyce węzła w Console. Oba widoki
odczytują ten sam obiekt `history` DTO: przedziały czasowe źródła, liczbę wierszy
sprawdzonych/oczekiwanych, liczbę rekordów obecnych/przywróconych, czas weryfikacji,
zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka wyświetla swoje
wyjaśnienie, czas weryfikacji oraz osobny identyfikator źródła w polu `resolved`;
nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza
wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta
kolejka nie może zamienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk
odrzuca punkty wykraczające poza horyzont ich historii. Brakujące logi spoza wybranego
horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych archiwach
źródłowych; nie są ponownie wstawiane tylko po to, by znów zostać usunięte. Dowody
zatwierdzenia opisują stan audytu w konkretnym momencie, a nie trwałe przechowywanie
każdego ładunku. Kopie zapasowe bazy danych mogą niezależnie dowodzić istnienia UUID
logów oraz ich pełnej zawartości bez tworzenia drugiej kopii w tabeli produkcyjnej.

### Powtarzalne natywne pakiety węzła {#reproducible-native-node-bundles}

Przygotowuj natywne aktualizacje demona obok działającej wersji. Pakiet zawierający plik `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator odrzuca wszelkie zmiany w tym pliku blokady przed opublikowaniem katalogu kandydującego. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, ale wersje ich zależności przechodnich nie są zamrożone. Przygotowując powtarzalne wdrożenie we flocie, dołącz i zwaliduj plik blokady.

Instalacja i aktywacja są rozdzielone. Instalacja weryfikuje hasz archiwum, instaluje je w nowym katalogu równoległym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej kompletne potwierdzenie instalacji. Nie naprawia ona działającego wydania bezpośrednio w miejscu. Zależności natywne muszą zostać zbudowane i przetestowane pod kątem docelowego systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node; zamrożone środowisko z systemu macOS nie jest pakietem dla systemu Linux.

Demon, który nadal jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu przy pełnej aktualizacji węzła. Najpierw zarejestruj dokładny inwentarz uruchomionych i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, czy też dostarcza odwracalny kontrakt powiązania z frameworkiem. Przed pracami utrzymaniowymi zweryfikuj na odizolowanych kopiach zarówno kandydujące powiązanie, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zmian zachowaj wydania aplikacji, poświadczenia i dane; nigdy nie przywracaj starej bazy replikacji na wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje zapisane na dysku deklaracje rozruchowe wcześniej działających aplikacji za pomocą odizolowanego czytnika wersji kandydującej, obsługującego pliku wykonywalnego Node, argumentów wstępnego ładowania (`preload`), katalogu roboczego oraz prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie powiązana; CLI oraz Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentarzu ani w potwierdzeniach odzyskiwania. Identyczne ścieżki rozruchowe są sprawdzane jednokrotnie, aplikacje offline nie są importowane, a aplikacje klasyczne pozostają objęte swoimi kontraktami powiązań i kondycji. Odczyt ma łączny limit czasu wynoszący dwie minuty. Weryfikuje to program ładujący względem bieżących powiązań aplikacji; nie zastępuje to testowania kandydujących powiązań na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej kompletny fizyczny graf zależności npm, a także hasze pakietów oraz natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node posiada wbudowany moduł o tej samej nazwie; manifest podstawiający moduł wbudowany może przejść weryfikację hasza, a mimo to zawieść przy imporcie takim jak `process/`. Przechowuj weryfikator oraz migawkę zależności każdej rejestracji wraz z jej artefaktami i odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję, uwierzytelnianie RPC oraz postęp replikacji każdej wcześniej działającej aplikacji. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po osobno przygotowanym przejściu rezydującego właściciela; zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj mastera i węzły niezależnie od siebie. Nowe mastery dołączają wersjonowane
potwierdzenie zawierające `committedIds` oraz `discardedIds`; stare węzły ignorują to
dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia odbioru, zapisując je jako
niezweryfikowane. Worker, który wyłącznie wypycha dane do niestandardowego odbiornika, musi
obsługiwać uwierzytelnione pobieranie przed aktualizacją swojego kontrolera. Przed
posunięciem wdrożenia dalej sprawdź, czy pojawił się świeży status mesh oraz nowe
potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo
dopisywane wpisy używają w warstwie sieciowej trwałej losowej epoki bufora oraz sekwencji.
Nowa lokalna baza danych nie może więc kolidować z identyfikatorami poprzedniej bazy
w księdze mastera. Potwierdzenie z innej epoki zostaje odrzucone. Przywrócenie migawki
bazy danych nie jest równoważne utworzeniu nowej bazy danych: przywróć cały jej stan
jednocześnie i skoordynuj ponowne odtworzenie z masterem. Nie kopiuj tabel ani nie resetuj
sekwencji ręcznie.

Dowody w SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron,
opartego na Titan i Kysera. Zmiany schematu oraz historia migracji są zatwierdzane
razem. Migracja ma charakter addytywny i nie posiada destrukcyjnego automatycznego
wycofywania. Starsze mastery mogą potwierdzać partie z nowych węzłów, ale ich potwierdzenia
pozostają niezweryfikowane. Gdy węzeł zacznie wysyłać identyfikatory kwalifikowane epoką,
obniżenie wersji jego pliku binarnego wymaga jawnego planu zgodności: starszy producent
wróciłby do numerycznych identyfikatorów i mógłby ponownie wysłać oczekujący wpis pod
innym kluczem księgi. Sprawdzenia zgodności backendu obejmują zarówno rejestry migracji
mastera, jak i lokalnego węzła. Migracja mastera `014_replication_receipts` oznacza
historyczne wyniki jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie można
wiarygodnie wywnioskować. Księga deduplikacji posiada okno retencji; nie jest to
nieograniczone archiwum gwarantujące jednokrotne dostarczenie (`exactly-once`).

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host z systemem Linux może otrzymać zakwalifikowanego operatora i plan hosta, podczas gdy jego bieżące usługi działają nieprzerwanie. Traktuj dostarczenie i aktywację jako oddzielne zatwierdzenia. Używaj konta administratora i zachowuj oryginalne identyfikatory skrzynek odbiorczych, skróty manifestów oraz przeglądy dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Odczytuje rekord kontrolera bez kontaktowania się z węzłem. |
| Przyjęcie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogu oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej oraz manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` zwraca skrót. `install` i `inspect` wymagają tego skrótu oraz oryginalnego manifestu. Instalacja pozostawia wybór środowiska uruchomieniowego bez zmian. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka odbiorcza oraz manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z `review`. Użyj go dla `operator` lub `plan`, a także do późniejszego `inbox-status` lub `inspect`. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu**, jej manifestu, przeglądu odbiorcy oraz rewizji natywnego wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczbę aplikacji i kontenerów. |
| Obserwacja bezpośredniego przełączenia | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Sprawdzaj zachowane podglądy środowiska uruchomieniowego, wznawiaj obserwację po utracie połączenia SSH lub kontrolera albo uzgadniaj niezależnie ukończoną instalację bezpośrednią na nieuruchomionym planie schematu 5 (`observe-external --review <sha256>` z użyciem zaakceptowanego przez host skrótu potwierdzenia z `runtime update status --journal`) bez zatrzymywania obciążeń ani ponownego wykonywania `apply`. |
| Para menedżera użytkownika Linux | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Umieść archiwum zakwalifikowanego operatora menedżera użytkownika (`xec host-operator --user-pair`), obserwuj i dostarcz plan `userDeploymentPolicy` schematu 1 oraz wykonaj lub obserwuj zatwierdzone polecenie rezydującej pary użytkownika (`xec update deploy <policy>` z `kind: 'user'`). |

To są nazwy poleceń. Użyj `--help` przypiętego CLI, aby sprawdzić wymagane dane wejściowe. Tylko polecenie `apply` przejścia może zażądać przejrzenego przełączenia. Zarówno `apply`, jak i `recover` wymagają oryginalnego skrótu przygotowania w `--review`, oprócz skrótu odbiorcy w `--recipient-review`.

Do bezobsługowej, bezpośredniej podmiany na zimno A→C wszystkich trzech ról w Linux systemd (w tym systemd 249, z użyciem dosłownych argumentów `systemd-run`) użyj `xec update deploy <policy>` lub `xec update host-auto <policy>`, gdy kandydat C ogłasza `directPairRestartProtocol: 1` (zakwalifikowany na Node `22.23.4` lub `24.10.0` z dwoma kolejnymi potwierdzeniami natywnej kompilacji `[A, C]`, przećwiczony pod kątem automatycznego wycofania po 3 nieudanych kontrolach stanu w ciągu co najmniej 30 s). W przypadku hostów z menedżerem użytkownika Linux (`kind: 'user'`) polecenie `xec host-operator <commit> ... --user-pair` rejestruje zweryfikowane archiwum operatora menedżera użytkownika w `$OMNITRON_HOME/user-pair-operators/<review>`, a `xec update deploy <policy>` steruje etapowaniem backendu w ramach pojedynczego przeglądu, wstrzymaniem/weryfikacją/zwolnieniem bramy (`omnitron stack maintenance --user-hold <hex>`) oraz przekazaniem sterowania do rezydującej pary użytkownika (gdzie `verifyManagedBoot` ponownie weryfikuje zainstalowane potwierdzenia, pliki wykonywalne, infrastrukturę i drzewa wydań podczas restartów rezydujących procesów). Użyj `xec update fetch <commit> ... --baseline-catalog <file>`, aby oddzielić pobieranie archiwów od blokad odczytu względem przejrzanego pliku `NATIVE.json`, `xec update supersede-deploy <node-id> <request-id> --accepted <file>`, aby wycofać nieaktualny wpis `pending: 'prepare'` w lokalnym dzienniku po zaakceptowanej instalacji bezpośredniej (nigdy po niepewnym `apply`), oraz `xec host-client`, aby wygenerować program uruchamiający z uprawnieniami `0700`, który zrzuca uprawnienia roota za pomocą `runuser` dla wybranego CLI konta usługi.

**W przypadku utraty odpowiedzi** zachowaj tę samą skrzynkę odbiorczą. Przy instalacji odbiornika użyj `receiver inspect`. Przy pasywnym dostarczaniu porównaj `delivery inbox-status` z `delivery inspect`. Przy przejściu sprawdź `system-transition status` / `observe` oraz oryginalne potwierdzenia instancji i operatora przed rozważeniem odzyskiwania. Wysłanie kolejnego żądania zastosowania zmian może przerwać przełączenie, które jest już w toku.

### Przejęcie kontroli po stronie hosta {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` weryfikuje zarejestrowany punkt końcowy, konto oraz fizyczną instancję przed odebraniem plików. `omnitron service system-preview` odczytuje oba zachowane podglądy środowiska uruchomieniowego na koncie usługi, a `omnitron service system-transition` (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) nadzoruje przejrzane przejście pary systemd. W przypadku hostów z menedżerem użytkownika Linux polecenia `omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`) oraz ukryty worker `omnitron service user-pair-maintenance` obsługują dzierżawione umieszczanie operatora, powiązanie planu, wstrzymania bramy i jednorazowe wykonanie. Uzgadnianie po stronie hosta pozwala zbadać przerwaną operację. Uruchomienie w przód po zewnętrznej podmianie wymaga osobnego skrótu `review-forward`. `omnitron service system-transition-worker` to ukryty worker uruchamiany przez mechanizm przejść. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hosta 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md), [przewodnik wdrożenia](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) oraz [przewodnik pojemności klastra](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md), aby zapoznać się z danymi wejściowymi kwalifikacji, warunkami przyjęcia, politykami pojemności replik oraz procedurami odzyskiwania.

### Pojemność klastra i przyjmowanie kroczące {#cluster-capacity-and-rolling-admission}

Zadeklaruj opcjonalne pole `capacity` (`StackCapacity`) dla stosu w pliku `omnitron.config.ts`, aby obliczać wymaganą liczbę replik (`serving + reserveNodes` na podstawie szczytowej liczby połączeń, szczytowej liczby żądań na sekundę i zapasu mocy) oraz opcjonalny minimalny koszt hosta. Kroczące wdrożenia w klastrze wstrzymują się automatycznie, jeśli pozostanie mniej niż `required - 1` innych gotowych hostów (z obserwacjami nie starszymi niż `<= 30s`), nadają priorytet właścicielowi migracji, a następnie potwierdzonym pustym lub zatrzymanym slotom, oraz przypinają przydział bazy Redis dla całego stosu przed wyborem na poziomie węzła. Sprawdzaj i przygotowuj rozszerzenia za pomocą `omnitron topology capacity <project> <stack> [--draft]`.

## Wzorce wieloregionowe {#multi-region-patterns}

Używaj odrębnego identyfikatora klastra oraz bazy autoryzacyjnej dla każdego niezależnego regionu. Pojedyncza płaszczyzna sterowania obejmująca wiele regionów wymaga, aby każdy uczestnik był w stanie osiągnąć tę samą zapisywalną bazę główną w ramach swojego budżetu dzierżawy. Niezależnie administrowane węzły mogą korzystać z inwentarza floty i replikacji bez rejestrowania się w klastrze.

## Utrata łączności i przełączenie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczną władzę, gdy odnowienie dzierżawy zakończy się niepowodzeniem lub upłynie lokalny termin ważności. Worker, który nie może odczytać autorytatywnej bazy głównej, odmawia wykonania nowego efektu zatrzymania. Baza zapasowa dostępna tylko do odczytu nie może autoryzować zatrzymania. Po odzyskaniu bazy danych porównaj przywróconą historię dzierżaw z epokami zaakceptowanymi przez odbiorców. Starsza epoka lub konfliktująca inkarnacja w tej samej epoce wymaga uzgodnienia. Zachowaj dotychczasowych właścicieli aplikacji i sprawdź potwierdzenia węzłów przed ponowieniem częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdzenie stanu klastra | `omnitron cluster status` |
| Zrzeczenie się bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Rejestracja węzła | `omnitron node add --name N --host H ...` |
| Sprawdzenie wszystkich węzłów | `omnitron node check` |
| Wyświetlenie członków floty i blokad | `omnitron fleet list` |
| Nałożenie blokady rozmieszczania (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Wznowienie opróżnionego członka | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Zwolnienie opróżnionego członka w trybie offline (administrator) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Łączność poszczególnych węzłów | `omnitron node check <id>` |
| Ćwiczenie dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgodnienie metryk workera | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszego efektu.** Wymagaj aktualnej epoki w transakcji bazodanowej lub po stronie zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.** Wszyscy pretendenci muszą korzystać z jednej zapisywalnej bazy autoryzacyjnej, której odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania równorzędnego z dzierżawami PostgreSQL.** Przeprowadź wszystkich włączonych uczestników przez przejrzany plan przed dopuszczeniem skoordynowanej pracy.
- **Usuwanie wygasłych wierszy dzierżaw.** Resetuje to epoki odgradzania (fencing epochs); zwalniaj własność bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokady.** Konfiguruj skończone limity czasu pozyskania z puli; operacje dzierżawy już ograniczają czas zapytań SQL oraz oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskim opóźnieniu.** Jest to replikacja wsadowa z nominalnym taktem pobierania z węzła głównego co 15 s. Do koordynacji między demonami w czasie rzeczywistym używaj bezpośredniego RPC do odpowiedniej usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle podrzędnym z oczekiwaniem propagacji zmian.** Węzły podrzędne podlegają konfiguracji węzła głównego. Zmiany zostaną nadpisane przy kolejnej synchronizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce klastra w architekturze
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
