---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster + flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu, operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Klaster + flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, ich koordynacją zajmują
się dwa podsystemy: **klaster** (wybór lidera, spójność płaszczyzny sterowania)
oraz **flota** (inwentarz węzłów, zapytania między węzłami).

Ta strona omawia oba podsystemy. Operatorzy środowisk jednowęzłowych mogą ją
pominąć — żaden z nich nie działa bez ustawienia `cluster.enabled: true` ani
bez zarejestrowanych węzłów floty.

Zweryfikowano na podstawie `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do pojęć właściciela, strażnika, topologii
węzłów oraz terminologii Console, zacznij od
[przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ------- | --------- | -------------------- |
| Klaster | Lider / węzeł podległy (follower) w małej grupie demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje między węzłami floty | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Replikacja wsadowa między demonami | `OmnitronSync` |

Demon w roli `role: master` pełni funkcję płaszczyzny sterowania. Demon w roli
`role: slave` działa autonomicznie i synchronizuje dane z węzłem głównym przez
`OmnitronSync`. Opcjonalna koordynacja klastra obserwuje aktualnego posiadacza
dzierżawy bazodanowej za pośrednictwem `OmnitronCluster`; nie przenosi ona
automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Czego użyć |
| ------------ | ---------- |
| Pojedyncza maszyna, bez potrzeby HA | Żadnego z nich — domyślne `role: master`, bez klastra |
| Wiele maszyn, bez koncepcji lidera (każdy demon niezależny) | Flota — rejestruj węzły i wykonuj na nich zapytania |
| Wiele kontrolerów wymagających wspólnej obserwacji uprawnień | Opcjonalna koordynacja przez dzierżawę PostgreSQL; efekty zewnętrzne nadal wymagają mechanizmu fencing po stronie odbiorcy |
| Środowisko wieloregionalne z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym węzłem master | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Autorytatywna koordynacja w PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` przechowuje tożsamość kontrolera, świeżą inkarnację dla
każdego cyklu życia procesu, trwałą dziesiętną epokę oraz czas wygaśnięcia mierzony
przez PostgreSQL. Migracja `016_cluster_lease` tworzy tę tabelę za pośrednictwem
fasady migracji Omnitron. Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to dawną implementację wyboru między równorzędnymi węzłami (peer-election).
`requestVote` oraz `leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie
może ogłosić się liderem, zmienić kadencji (term) ani zablokować wyborów. Wszystkie
pozostałe metody RPC klastra wymagają uwierzytelnionych uprawnień.

Przejęcie i odnowienie są zatwierdzane synchronicznie. Rywalizujące węzły
serializują się na tym samym wierszu bazy danych; zwolnienie dzierżawy zachowuje
epokę zamiast jej usuwania. Nowy właściciel otrzymuje wyższą epokę. Wygasłego
przydziału nie można odnowić, a poprzedni właściciel nie może zwolnić dzierżawy
swojego następcy. Ciągi dziesiętne zachowują wartości epok przekraczające bezpieczny
zakres liczb całkowitych w JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy rywalizujący uczestnicy muszą korzystać z tej samej zapisywalnej bazy danych.
Jej polityka odzyskiwania i przełączania awaryjnego (failover) musi zachowywać
zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie niezależne
kworum Raft ani replikowany dziennik poleceń Omnitron.

### Uprawnienia i fencing efektów {#authority-and-effect-fencing}

Worker dopuszcza zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu podpisu
Ed25519 kontrolera oraz odczytaniu bieżącej dzierżawy z zapisywalnego węzła
głównego PostgreSQL. Podpisany plan wiąże zarejestrowany klaster i węzeł, źródłowy
projekt i stos, rewizję właściciela, generacje aplikacji, niezmienne identyfikatory
kontenerów oraz czas wygaśnięcia. Worker zapamiętuje najwyższą zaakceptowaną epokę
w swoim trwałym stanie. Ponownie sprawdza uprawnienia pomiędzy zamknięciem aplikacji,
wycofaniem infrastruktury i usunięciem kontenerów. Utrata dzierżawy może zostawić
stos w stanie częściowego zatrzymania. Przed kontynuowaniem sprawdź wynik dla
każdego węzła i uzyskaj świeży plan od aktualnego lidera. Prace przyjęte przed
przekazaniem roli mogą zostać dokończone. Nieosiągalny węzeł pozostaje
niepotwierdzony.

Do efektów wykonywanych w ramach tej samej transakcji PostgreSQL używaj
`PostgresLeaseStore.withLease`. Protokół odbiorcy obsługuje operacje `stack.stop`
oraz `stack.resume-installed`. Odzyskiwanie wiąże ostatnie zatrzymanie węzła,
generacje aplikacji, zachowane wydanie, konfigurację uruchamiania i rozmieszczenie
(placement) z nową podpisaną operacją. Każdy węzeł sprawdza aktywną dzierżawę przed
otwarciem swojego właściciela oraz przed wysłaniem każdego uruchomienia. Uruchomienie
już dopuszczone może zakończyć się mimo zmiany lidera. Kolejne uruchomienia wymagają
aktualnych uprawnień. Plan odzyskiwania ma pięciominutowe okno dopuszczenia. Nowe
wdrożenia i udostępnianie infrastruktury wymagają oddzielnych adapterów odbiorcy.
Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).
Przełączanie awaryjne usług stanowych wymaga dodatkowo mechanizmu fencing
egzekwowanego przez usługę danych. Zobacz [bramki dostarczania](./release-readiness.md).

Kontroler ogranicza lokalną świeżość od momentu **przed** wysłaniem żądania do bazy
danych, używając czasu monotonicznego oraz zegarowego strażnika wygaśnięcia na
wypadek uśpienia hosta (a przed przedłużeniem dzierżawy sprawdza
`NodeLease.authorizeRenewal`). Opóźniona odpowiedź nie może rozpocząć nowego pełnego
czasu życia dzierżawy. Awaria bazy danych, nieudane odnowienie lub wygasłe
potwierdzenie sprawiają, że kontroler staje się węzłem podległym (followerem).
Oczekujące żądania nie mogą go przywrócić do roli lidera po zamknięciu ani po
ustąpieniu z roli zleconym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` we wspólnej bazie danych pełniącej
rolę źródła uprawnień. Skonfiguruj środowisko usługi demona za pomocą zmiennej
`OMNITRON_CLUSTER_DATABASE_URL`. Nadaj kontrolerom uprawnienia `SELECT`, `INSERT`
oraz `UPDATE` do tabeli `titan_database_leases`. Workery wymagają wyłącznie
`SELECT`. Połączenia zdalne wymagają parametru `sslmode=verify-full`. Stosuj
politykę przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy
dzierżawy.

Ustaw następujące pola w prywatnym pliku `$OMNITRON_HOME/config.json` danej
instancji. Użyj tego samego identyfikatora klastra dla wszystkich uczestników oraz
unikalnego, stabilnego identyfikatora odbiorcy dla każdej instalacji. Przypnij
pasujący `nodeId` każdego celu w topologii jego stosu. Adres węzła może się
zmieniać niezależnie od tożsamości, która przyjęła przydział.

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

Dwa pola czasowe są opcjonalne. Każda dzierżawa musi obejmować co najmniej trzy
interwały sygnału heartbeat. Kontrolery potrzebują również lokalnej tożsamości we
flocie na potrzeby wyborów. Trwała rejestracja workera odrzuca brak konfiguracji lub
inną tożsamość przy restarcie. Zwykłe floty z pojedynczym kontrolerem mogą
korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Autoryzacja | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna stanu uprawnień, epoka, zaobserwowany lider i świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie tej epoki i odczekanie jednego interwału dzierżawy przed ponownym konkurowaniem |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler ma obecnie potwierdzony, świeży przydział |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w polu `fencedOperations`.
W automatyzacji używaj `omnitron --json cluster status`. Pole `participant`
rozróżnia kontroler, zarejestrowanego workera oraz samodzielnego demona. Workery
zgłaszają swoją zarejestrowaną tożsamość. Starszy węzeł bez usługi diagnostycznej
zwraca nieznany typ uczestnictwa oraz niezerowy kod wyjścia CLI. Kontrola wstępna
odzyskiwania (recovery preflight) osobno sprawdza możliwości właściciela procesu
oraz zachowane dowody. Pole `term` jest dziesiętnym ciągiem znaków reprezentującym
epokę albo wartością `null`, gdy nie zaobserwowano żadnych uprawnień. Wygasła
obserwacja nie zawiera pola `leaderId`. Dawne pole `votedFor` zostało usunięte.
CLI zgłasza te same uprawnienia i przyczyny, które są zwracane do diagnostyki węzła
w Console.

Jeśli zwolnienia dzierżawy nie można potwierdzić, operacja ustąpienia z roli
(step-down) zgłasza błąd; lokalny kontroler pozostaje zdegradowany, a dzierżawa
w bazie danych wygasa w normalnym trybie. System nigdy nie zakłada, że inny
kontroler przejął już rolę. Zamykanie procesu unieważnia również oczekujące wyniki
przejęcia lub odnowienia przed zwolnieniem uprawnień.

### Granica aktualizacji {#upgrade-boundary}

Przed podmianą backendu przygotuj addytywne rozszerzenie schematu i zachowaj
zweryfikowany artefakt do wycofania zmian (rollback). Istniejące procesy
master/slave nie wymagają włączania koordynacji klastra. Nie mieszaj starszych
kontrolerów z wyborem peer-election z kontrolerami opartymi na dzierżawie we
włączonej płaszczyźnie sterowania: wyłącz stary mechanizm wyboru na wszystkich
jego uczestnikach przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana ani
nie przenosi działających obciążeń, ani nie dowodzi bezpieczeństwa przełączania
awaryjnego usług stanowych.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy narzędzie śledzące skróty konfiguracji (hash tracker), gdy uruchamianie
klastra zakończy się powodzeniem na kontrolerze. Narzędzie to udostępnia funkcje
pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja plików
ekosystemu między kontrolerami nie jest podpięta do uruchamiania demona. Wdrażaj
sprawdzone deklaracje na każdym kontrolerze niezależnie.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Jest to pojęcie odrębne od klastra. Flota to dowolny zbiór zarejestrowanych węzłów;
nie wymagają one wyboru lidera.

| Metoda | Autoryzacja | Efekt |
| ------ | ----------- | ----- |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według identyfikatora |
| `getSummary()` | viewer | Zbiorczy stan zdrowia i liczby |
| `registerNode(registration)` | operator | Dodaj węzeł do floty |
| `removeNode({nodeId})` | operator | Usuń |
| `setRole({nodeId, role})` | operator | Awansuj / degraduj |
| `drainNode({nodeId})` | operator | Nałóż blokadę rozmieszczania na punkt końcowy (`{ success, drainRevision }`); działające procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | operator | Usuń blokadę rozmieszczania, gdy sygnał heartbeat węzła jest świeży (`<= 30s`) i `drainRevision` się zgadza |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Usuń blokadę rozmieszczania na węźle offline i oznacz go jako offline |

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

`FleetSummary` zgłasza również `drainingNodes` obok liczb węzłów online i offline.
Opróżnianie (draining) nakłada blokadę przyjęć na dokładnie ten punkt końcowy
(`host` bez rozróżniania wielkości liter + `port`), dzięki czemu nowe
rozmieszczenia go pomijają, podczas gdy działające obciążenia pozostają aktywne do
czasu ich jawnej migracji lub zatrzymania.

### Żywotność floty {#fleet-liveness}

Harmonogram węzła master aktualizuje własny zarejestrowany wiersz w skonfigurowanym
interwale kontroli zdrowia. Zdalny stan zdrowia i łączność pochodzą ze sprawdzeń
zarejestrowanych węzłów oraz uwierzytelnionych obserwacji sieci mesh. Wywołujący nie
może zaktualizować żywotności dowolnego węzła, podając jedynie jego identyfikator.

Próg wykrywania stanu offline we flocie jest sterowany przez
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje aktywny rejestr; `OmnitronNodes` przechowuje
**zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH, historię stanu
zdrowia). Zakresy te częściowo się pokrywają, ale służą różnym celom.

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
- **Wdrożenia i rejestracja w systemie Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` obok operacji dostarczania,
  podglądu, przejścia oraz par użytkowników (łącznie 56 metod publicznych).

### Paski dostępności {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca historyczny stan zdrowia
pogrupowany w przedziały czasowe. Aplikacja webowa używa go do wyświetlania
zielono-żółto-czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| -------- | ----------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako odsetek w zakresie
`0.0–1.0`. (Worker monitora zdrowia w demonie utrzymuje dłuższe okno retencji —
`retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ale wartości te regulują
przechowywanie wyników kontroli, a nie domyślny podział na okna czasowe tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły slave lokalnie zbierają metryki, logi,
ślady (traces) oraz zdarzenia alertów. Węzeł master co 15 sekund pobiera partie
danych przez uwierzytelnione połączenie Netron, przyjmuje je, a następnie
potwierdza identyfikatory zaakceptowane, zduplikowane lub jawnie odrzucone.
Wpisy, których obsługa się nie powiodła, pozostają w stanie oczekiwania.

| Metoda | Działanie |
| ------ | ------ |
| `drainBuffer({limit?})` | Po stronie węzła slave: pobiera oczekujące dane bez czekania na okresową synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwalnia identyfikatory i zapisuje ich wynik: zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzony rozmiar w bajtach i wiek kolejki, trwała historia potwierdzeń, ciągły postęp oraz zarejestrowane straty |

Dla zachowanej historii używaj metod `readUnverifiedMetrics` oraz
`acknowledgeReconciliation` za pośrednictwem
[uzgadniania po stronie kontrolera](#reconcile-historical-metric-receipts).
Przeznaczone wyłącznie do komunikacji między maszynami metody `issueAlertDrill`
i `inspectAlertDrill` realizują stronę workera w ramach
[ćwiczenia dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

Dla zarejestrowanych węzłów kontroler zawsze otwiera tunel SSH za pomocą Xec do demona i przekazuje swój token typu bearer wyłącznie do nasłuchującego interfejsu loopback o adresie numerycznym. Sam osiągalny publiczny port TCP pozwala jedynie na test żywotności (liveness probe). Wbudowany dialer sieci mesh wystawia dla każdego węzła pięciominutowe poświadczenie z rolą `service_role`. Odnawia je na tym samym połączeniu równorzędnym (peer) Netron na 30 sekund przed wygaśnięciem, konsolidując współbieżne wywołania oraz odczyty sygnałów heartbeat. Tunel SSH oraz działające operacje pozostają nienaruszone. Węzeł niezależnie weryfikuje podpisaną tożsamość i jej termin ważności przy każdym wywołaniu.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie wstrzymuje wysłanie oczekującej operacji i powoduje ponowne połączenie ze świeżym poświadczeniem; nie powtarza natomiast mutacji po stronie aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, podczas gdy przekroczenie limitu czasu transportu nie jest traktowane jako dowód błędnego sekretu. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError` bez zawartości samych poświadczeń. CLI i Console odróżniają wygasłą tożsamość od sprawnego, uwierzytelnionego połączenia.

Podczas wprowadzania wygasania tokenów weryfikowanego dla każdego wywołania należy najpierw zaktualizować węzeł master, a dopiero potem węzły podrzędne: starsze węzły master nie potrafią odnowić tożsamości przyjętego peera. Niestandardowy dialer może dostarczać `refreshCredential` oraz `expiresAt`; poświadczenia nieodnawialne wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może sprawdzić żywotność, ale nie może prowadzić replikacji.

Uwierzytelnianie sieci mesh wymaga od zdalnego demona potwierdzenia podmiotu (principal) typu `service_role` o skończonym czasie ważności. Ping dowodzi jedynie osiągalności. Odczyt wersji wydania na potrzeby dopuszczenia (admission), odpytywanie kolejki wychodzącej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego peera. Jeśli wiele zarejestrowanych identyfikatorów węzłów wskazuje na ten sam adres demona, adres ten pozostaje niedostępny do sterowania do czasu jednoznacznego uporządkowania rejestracji.

Wdrożenia stosów (stacków) korzystają z tego samego wpisanego hosta demona, portu i opcjonalnego identyfikatora węzła co sieć mesh. Błąd rejestru lub magazynu zaufania (trust store) zatrzymuje wdrożenie przed wysłaniem operacji przez SSH.

Na etapie uruchamiania SSH porównaj zaobserwowany odcisk palca hosta z niezależnie zweryfikowaną, zaufaną kopią przed jego zatwierdzeniem. Automatyzacja wykorzystuje zarejestrowany przypięty klucz (pin) dla dokładnego hosta, portu SSH i użytkownika. Bez takiego przypięcia Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` na koncie kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim będzie mogła otrzymać poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Mechanizm zaprojektowano z myślą o replikacji **spójnej ostatecznie (eventually consistent)**:
- Węzły slave buforują włączone kategorie danych w lokalnej bazie SQLite w trybie WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może wymusić usunięcie najstarszych niedostarczonych wpisów; takie straty są rejestrowane.
- Pobieranie przez węzeł master jest wznawiane po ponownym nawiązaniu uwierzytelnionego połączenia; wpisy zakończone błędem pozostają w buforze.
- Ponawianie połączenia wykorzystuje wykładnicze wycofywanie (exponential backoff); procesy aplikacji działają nadal niezależnie.
- Idempotentne partie danych — bezpieczne do ponownego wysłania.
- Rozwiązywanie konfliktów: w przypadku konfiguracji wygrywa znacznik czasu węzła master; dane z węzłów slave są zapisywane wyłącznie przez dopisywanie (append-only).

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

Jeśli węzeł master jest niedostępny (offline), aplikacje na węzłach slave działają
nadal niezależnie. Replikacja przechowuje dane do wysokości skonfigurowanego
limitu bufora. Po powrocie węzła master oczekujące dane są opróżniane w kolejnych
cyklach synchronizacji; status zachowuje również dowody wszelkich strat.

### Oddzielny odczyt stanu połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz szczegóły węzła w Console korzystają z tej
samej interpretacji za pośrednictwem bezpiecznego dla przeglądarki punktu wejścia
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

Połączony kanał RPC dowodzi osiągalności, a nie działania replikacji. Zanim węzeł
master zaraportuje postęp, wymagany jest świeży status. Pusta kolejka jest
opróżniona; niedawne potwierdzenie przy niewielkim wieku kolejki oznacza nadążanie
na bieżąco. Stare oczekujące dane oznaczają nadrabianie zaległości, a kolejka bez
niedawnego potwierdzenia jest opóźniona. Czasy trwania mierzone są na węźle
źródłowym, aby rozbieżność zegarów między hostami nie generowała pozornych opóźnień.

Nowe węzły raportują dokładny rozmiar ładunków UTF-8 w bajtach. `bufferSize`
obejmuje ładunki oczekujące; `retainedBufferSize` uwzględnia dodatkowo wpisy
zwolnione oczekujące na usunięcie przez retencję. Żadna z tych wartości nie jest
rozmiarem bazy SQLite, jej indeksów ani pliku WAL w systemie plików. Singleton
utrzymywany przez wyzwalacze transakcyjne wraz z indeksowanymi wyszukiwaniami
dostarcza status bez skanowania całej kolejki przy każdym odpytaniu. Starsze
schematy korzystają z mechanizmu zapasowego opartego na pomiarze (fallback).

Opcjonalny obiekt `evidence` przetrwa podmianę demona i zwykłą retencję:

| Pole | Znaczenie |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; dla wcześniejszych danych nie przyjmuje się żadnych gwarancji |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągły zakres numerów sekwencyjnych, które nie są już oczekujące; może obejmować odrzucenia lub usunięcia z powodu limitu |
| `committedThrough` | Ciągły zakres trwałych potwierdzeń ładunku od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone przez pierwotne zatwierdzenie w bazie danych lub późniejsze uzgodnienie powiązane z ładunkiem |
| `discardedRows` | Trwale odrzucone wpisy zwolnione z kolejki po zapisaniu faktu ich odrzucenia |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu zapisu ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Utrwalone znaczniki czasu potwierdzonych zatwierdzeń i znanych strat |
| `reconciliation` | Późniejsze pola `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Wartość zero dla `unverifiedRows` obejmuje tę zapisaną epokę od `firstTrackedId`.
Starsze buforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiorca
pochodzi sprzed wprowadzenia rozliczania potwierdzeń. Ten brak nie dowodzi ani
trwałości zapisu, ani straty; wiersze te znajdują się poza tą granicą uzgadniania
i nie są po cichu uznawane za potwierdzone.

Te pola sekwencji są ciągami znaków, co zachowuje precyzję liczb całkowitych.
Granica przed pierwszym śledzonym wpisem oznacza, że nie udowodniono jeszcze żadnego
ciągłego potwierdzenia. Liczniki odnoszą się do wskazanej epoki śledzenia. Straty
pozostają widoczne nawet wtedy, gdy kolejka stanie się pusta; restart ani cykl
retencji nie mogą ich wymazać.

Węzeł master utrwala wynik każdego potwierdzenia w tej samej transakcji co same
dane. Utracona odpowiedź i powtórzona partia zachowują ten wynik: wcześniejsze
odrzucenie nigdy nie zamienia się w zatwierdzony duplikat. Jeśli zapisanie
odrzucenia się nie powiedzie, źródło pozostawia ten wpis jako oczekujący.
Począwszy od migracji `015_persistent_metrics`, metryki są zapisywane przez
adapter PostgreSQL frameworka Titan w tej samej transakcji. Pomyślne potwierdzenia
dowodzą zatem, że zarówno ładunek, jak i wpis w rejestrze (ledger) zostały
zatwierdzone. Zachowywany jest pierwotny znacznik czasu pomiaru oraz uwierzytelniony
węzeł źródłowy.

Na zaktualizowanych demonach węzłów slave adapter SQLite frameworka Titan zapisuje
historię wykresów i kolejkę wychodzącą (outbox) replikacji w jednej transakcji.
Niepowodzenie zapisu do kolejki wychodzącej wycofuje obie operacje; ponowienia z
tymi samymi identyfikatorami próbek nie dodają duplikatów. Zastępuje to znacznik
postępu odpytywania (watermark), który mógł pomijać opóźnione próbki. Retencja
wykresów nigdy nie usuwa niedostarczonych wpisów z kolejki wychodzącej.

Historyczne wartości `unverifiedRows` nie są automatycznie awansowane podczas
aktualizacji. Starszy odbiornik działający w pamięci mógł przyjąć wartości bez
utrwalenia ich pierwotnych próbek. Starsze węzły mogą natychmiast otrzymywać nowe
trwałe potwierdzenia, ale wymagają aktualizacji własnego backendu, aby uzyskać
atomową lokalną kolejkę wychodzącą. Limity bufora i liczniki znanych strat nadal
obowiązują; zobacz
[diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj polecenia `omnitron --json node reconcile <node>`, aby zbadać zachowane,
zwolnione wpisy metryk. Dodaj `--restore`, jeśli zamierzasz naprawić
zidentyfikowaną historię. Strony są ograniczone liczbą wpisów i bajtów, utrwalają
epokę/granicę źródła i zwracają kursor oparty na kluczu (keyset cursor). Zwykłe
zbieranie danych i replikacja działają nadal niezależnie.

Próbka pasuje wyłącznie wtedy, gdy zgadzają się nazwa metryki, aplikacja, węzeł
źródłowy, etykiety, pierwotny znacznik czasu oraz wartość. Wykresy po
przepróbkowaniu (resamplingu) nie są dokładnymi próbkami źródłowymi. Ponowne
użycie tożsamości z inną zawartością powoduje niepowodzenie transakcji. Brakująca
historia jest odtwarzana przy użyciu tej samej stabilnej tożsamości próbki i
adaptera PostgreSQL frameworka Titan co podczas zwykłego przyjmowania danych.
Odtworzenie starego punktu nie nadpisuje najnowszej wartości metryki typu gauge.

Dziennik `sync_reconciliations` węzła master zapisuje nowy dowód `present` lub
`restored`, skrót (hash) ładunku, tożsamość próbki, epokę źródła, pierwotny wynik
w rejestrze (ledger), identyfikator potwierdzenia oraz czas weryfikacji.
Odtworzone próbki, dowody i liczniki zbiorcze zatwierdzane są wspólnie. Pierwotne
stwierdzenie `sync_ingested` pozostaje zachowane: dzisiejsza naprawa nie dowodzi,
że starszy odbiorca zatwierdził dane podczas pierwotnego dostarczenia.

Po stronie źródła dowód musi pasować do wciąż zachowanego, niezmiennego ładunku i
epoki. Dziennik źródła, zmniejszenie `unverifiedRows` oraz zwiększenie
`committedRows` są zatwierdzane w jednej transakcji SQLite WAL/FULL.
Potwierdzenie rezerwuje zapis w SQLite przed odczytaniem migawki źródła, dzięki
czemu współbieżne przyjmowanie danych na żywo nie może unieważnić odroczonej
eskalacji z transakcji odczytu do zapisu. Pierwotne wartości `syncOutcome` i
`syncedAt` pozostają niezmienione. Powtórzone strony i utracone odpowiedzi nie
mogą policzyć ani odtworzyć wpisu dwukrotnie. Po błędzie ponów ten sam kursor;
nie ma potrzeby resetowania kolejki ani przywracania bazy danych. Inne kategorie,
przycięte ładunki, wpisy odrzucone, sprzeczna zawartość oraz inna epoka nie mogą
zostać poświadczone przez tę ścieżkę odzyskiwania metryk.

Opcjonalny dziennik ma własną, chronioną sumami kontrolnymi historię migracji
`sync_reconciliation_migrations`, korzystającą z publicznego narzędzia migracji
Omnitron za pośrednictwem Titan/Kysera. Dodaje dwie tabele i pozostawia główny
rejestr bez zmian. Zweryfikowany worker zbudowany z tego samego kodu może
uzgadniać starszy węzeł równolegle z jego działającym demonem, bez zmiany
właściciela aplikacji czy jednostek usługowych. Przypnij i zweryfikuj workera,
użyj istniejących natywnych zależności węzła i najpierw przetestuj ponowne
otwarcie jego bazy danych w starszym środowisku uruchomieniowym. Zwykłe CLI
korzysta z RPC i nigdy nie instaluje workera niejawnie.

Odtwarzanie respektuje ustawienie `monitoring.metrics.historyMaxAge`; już
zatwierdzone dane, których brakuje po upływie okresu retencji, nie są po cichu
wskrzeszane. Dowód zapisuje fakt wcześniejszego zatwierdzenia, a nie bezterminowe
przechowywanie ładunku ani dostępność repliki lub kopii zapasowej. Dzienniki
dowodów przechowują skróty i tożsamości niezależnie od retencji wykresów i
kolejki, bez pełnych ładunków. Dopóki pozostaje jakakolwiek nierozwiązana luka
historyczna lub odnotowana strata, ciągła granica jest konserwatywna i może
pozostawać na poprzednim poziomie. Przesuwa się poza ten obszar niepewności
dopiero wtedy, gdy wszystkie luki zostaną rozstrzygnięte i nie pozostaną żadne
znane straty. CLI i Console odróżniają liczby zweryfikowane/odtworzone od
nierozwiązanej historii; nieczytelny dziennik dowodów pozostaje jawnym błędem
diagnostycznym.

### Historia przed potwierdzeniami dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają oryginalnego, trwałego dowodu dostarczenia.
Standardowe polecenie `node reconcile` celowo pozostaje w granicach śledzonego
zakresu. Osobny audyt zachowanej historii pozwala ustalić, co aktualnie istnieje,
bez przepisywania pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii zachowaj następującą kolejność:

1. Zabezpiecz spójne migawki SQLite na węzłach źródłowych, zanim retencja
   kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki oraz kopie
   zapasowe PostgreSQL; wyklucz bazy walidacyjne i syntetyczne rekordy testów
   dymnych.
2. Zweryfikuj pokrywające się tożsamości źródeł względem ich pełnej zawartości.
   Połącz powtarzające się migawki według pierwotnej sekwencji bufora lub UUID
   logu. Zapisz hashe plików źródłowych, dokładne granice czasowe, liczby
   wierszy oraz wszelkie brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem systemu docelowego. Metryka musi
   zgadzać się pod względem oryginalnej nazwy, wartości, znacznika czasu oraz
   znormalizowanych etykiet. Przepróbkowany wskaźnik gauge nie jest oryginalnym
   pomiarem. Starsze logi SQLite przechowywały milisekundy zamiast przesyłanej
   sekwencji mikrosekundowej: porównuj je z zachowaną precyzją, uwzględniając
   wszystkie pola strukturalne oraz liczbę identycznych rekordów.
4. Odtwórz wyłącznie brakujące, kwalifikujące się rekordy.
   `reconcileHistoryPage` korzysta z adaptera transakcyjnego PostgreSQL
   dostarczanego przez Titan; ładunki danych, dowody stron i liczniki postępu
   są zatwierdzane łącznie przy użyciu trwałych ustawień PostgreSQL. W
   zweryfikowanym workerze utrzymaniowym jawnie określ uwierzytelniony
   transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron.
   Demon nigdy nie instaluje ani nie uruchamia takiego workera niejawnie.
5. Po odzyskaniu danych powtórz porównanie zawartości w trybie tylko do
   odczytu. Zachowaj migawki oraz raport z audytu wraz z informacją o
   wszelkich nierozstrzygniętych zakresach lub ograniczeniach precyzji.

Surowe pliki mogą dostarczać dodatkowe zdarzenia nieobecne w migawkach bazy
danych. Zachowaj oryginalne pliki na ich hoście, w tym ustalony zakres bajtów
dla aktywnych plików. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym
znacznikiem czasu i jednoznaczną tożsamością zdarzenia. Przed wstawieniem
sprawdź zarówno pełną zawartość strukturalną, jak i czas oraz komunikat
istniejącego zdarzenia: niezgodność metadanych oznacza jawny przypadek
nierozstrzygnięty, a nie zgodę na dodanie duplikatu lub nadpisanie starego
wiersza. Linie bez daty i niekompletne rekordy wieloliniowe pozostaw w
archiwum; liczba fizycznych linii nie jest liczbą utraconych zdarzeń.

Kolizję czasu i komunikatu można rozstrzygnąć wyłącznie na podstawie
dodatkowego dowodu tożsamości. Na przykład dwa sąsiednie rekordy cyklu życia w
tej samej milisekundzie mogą wskazywać różne wartości `workerId`. Zanim uznasz
je za dwa osobne zdarzenia, porównaj oryginalne linie, ich hashe oraz wszystkie
zapisane pola. Sama różnica w wartości metadanych nie rozstrzyga, czy zdarzenia
brakuje, czy też to samo zdarzenie zostało przekształcone.

Zatwierdzone odzyskiwanie zapisz jako nowy `HistoryManifest` z polem
`resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`),
`evidenceDigest` oraz zwięzłym `explanation`. Odwołanie musi pasować do już
zweryfikowanego źródła na tym samym węźle i w tej samej kategorii, ze znaną
dodatnią liczbą brakujących rekordów w luce, równą oczekiwanej liczbie w nowym
źródle. Oryginalny manifest i dowody stron pozostają niezmienione. Nieznane
liczności, zmienione odciski cyfrowe, konkurencyjne operacje odzyskiwania oraz
wygasłe rekordy nie mogą zamknąć luki. Dopiero końcowa transakcja zawierająca
wszystkie oczekiwane wiersze oraz poprawny łańcuch hashów udostępnia osobny
dowód odzyskania. Są to kontrolowane operacje utrzymaniowe, a nie nowe
wywołanie RPC przyjmujące dowolne flagi rozstrzygnięcia.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp, a
`sync_history_pages` — uporządkowane hashe stron oraz wyniki zatwierdzeń. Ich
osobna, chroniona sumami kontrolnymi historia migracji korzysta z narzędzia
uruchomieniowego Omnitron/Titan/Kysera. Strony tworzą łańcuch hashów, którego
końcowy skrót i łączna liczba wierszy muszą zgadzać się z manifestem źródła.
Utracona odpowiedź pozwala powtórzyć tę samą stronę; zmienione dane, przerwany
łańcuch lub sprzeczna tożsamość powodują niepowodzenie transakcji. Częściowy
import pozostaje jawnie oznaczony jako częściowy. Normalne przyjmowanie
danych, bieżące wskaźniki gauge, liczniki źródeł i własność aplikacji
pozostają bez zmian.

Pokrycie możesz sprawdzić poleceniem `omnitron node check <node>` lub rozwijając
sekcję **Historia przed potwierdzeniami · pokrycie i luki** w diagnostyce węzła
w Console. Oba widoki odczytują to samo DTO `history`: przedziały czasowe
źródła, liczbę sprawdzonych/oczekiwanych wierszy, liczbę obecnych/odtworzonych
rekordów, czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawnie
wykazane luki. Odzyskana luka wyświetla swoje wyjaśnienie, czas weryfikacji
oraz osobny identyfikator źródła w sekcji `resolved`; nierozstrzygnięte luki
pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza wcześniejszej
historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta kolejka
nie zamienia jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie
metryk odrzuca punkty wykraczające poza ich horyzont historii. Brakujące logi
spoza wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w
zachowanych archiwach źródłowych; nie są ponownie wstawiane tylko po to, aby od
razu ulec usunięciu. Dowody zatwierdzenia opisują stan z audytu w określonym
momencie, a nie trwałe przechowywanie każdego ładunku danych. Kopie zapasowe
bazy danych mogą niezależnie poświadczać istniejące UUID logów i ich pełną
zawartość bez tworzenia drugiej kopii w aktywnej tabeli.

### Powtarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator odrzuca każdą zmianę w tym pliku blokady przed opublikowaniem katalogu kandydata. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, ale wersje ich zależności przechodnich nie są zamrożone. Przygotowując powtarzalne wdrożenie we flocie, dołącz i zweryfikuj plik blokady.

Instalacja i aktywacja są oddzielone. Instalacja weryfikuje hash archiwum, instaluje pakiet w nowym katalogu równorzędnym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej kompletne potwierdzenie instalacji. Nie naprawia to działającego wydania w miejscu. Natywne zależności muszą być budowane i testowane pod kątem docelowego systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node; zamrożone środowisko z macOS nie jest pakietem dla systemu Linux.

Demon, który wciąż jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu podczas pełnej aktualizacji węzła. Najpierw utrwal dokładny inwentarz uruchomionych i zatrzymanych aplikacji, politykę startu projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, albo dostarczyć odwracalny kontrakt wiązania z frameworkiem. Przed oknem serwisowym zweryfikuj na odizolowanych kopiach zarówno wiązanie wersji kandydującej, jak i przywrócenie poprzedniego wiązania. Podczas wycofywania zmian zachowaj wydania aplikacji, poświadczenia i dane; nigdy nie przywracaj starej bazy replikacji na rekordy zebrane po utworzeniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje startowe aplikacji, które były wcześniej online, używając odizolowanego czytnika wersji kandydującej, pliku wykonywalnego Node obsługującego aplikację, argumentów preload, katalogu roboczego oraz prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie związana; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentarzu ani w potwierdzeniach odzyskiwania. Identyczne ścieżki startowe są sprawdzane raz, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami wiązania i kondycji. Cały odczyt ma łączny limit czasu wynoszący dwie minuty. Waliduje to mechanizm ładowania względem bieżących wiązań aplikacji, ale nie zastępuje testowania wiązań wersji kandydującej na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej pełny fizyczny graf zależności npm, a także hashe pakietów oraz natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node ma wbudowany moduł o takiej samej nazwie; manifest podstawiający moduł wbudowany może przejść sprawdzenie hasha, ale zawieść przy imporcie takim jak `process/`. Dla każdej rejestracji przechowuj jej weryfikator oraz migawkę zależności razem z jej artefaktami i odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję każdej wcześniej uruchomionej aplikacji, uwierzytelnianie RPC oraz postęp replikacji. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po osobno przygotowanym przejściu do rezydującego właściciela procesów; zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Aktualizacje stopniowe i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł główny (master) oraz węzły robocze niezależnie. Nowe węzły
główne dołączają wersjonowane potwierdzenie z polami `committedIds` i
`discardedIds`; starsze węzły ignorują dodatkowe pole. Nowe węzły wciąż
akceptują stare potwierdzenia odbioru, oznaczając je jako niezweryfikowane.
Worker, który wyłącznie wypycha dane do niestandardowego odbiornika, musi przed
aktualizacją swojego kontrolera obsługiwać uwierzytelniane pobieranie (pull).
Przed przejściem do kolejnego etapu wdrożenia sprawdź aktualny status sieci mesh
oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji
SQLite. Nowo dopisywane rekordy przesyłają w sieci trwałą, losową epokę bufora
oraz numer sekwencji. Dzięki temu nowa lokalna baza danych nie może kolidować w
rejestrze węzła głównego z identyfikatorami z poprzedniej bazy. Potwierdzenie z
innej epoki jest odrzucane. Przywrócenie migawki bazy danych nie jest
równoważne z utworzeniem nowej bazy: przywróć cały jej stan łącznie i skoordynuj
ponowne odtworzenie z węzłem głównym. Nie kopiuj tabel ani nie resetuj sekwencji
ręcznie.

Dowody SQLite korzystają z publicznego narzędzia uruchomieniowego migracji
Omnitron, opartego na Titan i Kysera. Zmiany schematu oraz historia migracji są
zatwierdzane łącznie. Migracja ma charakter addytywny i nie ma destrukcyjnego
automatycznego wycofywania. Starsze węzły główne mogą potwierdzać partie z
nowych węzłów, jednak ich potwierdzenia pozostają niezweryfikowane. Gdy węzeł
zacznie emitować identyfikatory kwalifikowane epoką, cofnięcie wersji jego pliku
binarnego wymaga jawnego planu zgodności: starszy nadawca wróciłby do
identyfikatorów numerycznych i mógłby ponownie wysłać oczekujący rekord pod
innym kluczem rejestru. Kontrole zgodności backendu obejmują rejestry migracji
zarówno węzła głównego, jak i lokalnych węzłów. Migracja węzła głównego
`014_replication_receipts` oznacza historyczne wyniki jako niezweryfikowane,
ponieważ wcześniejszych odrzuceń nie da się wiarygodnie wywnioskować. Rejestr
deduplikacji ma okno retencji; nie jest nieograniczonym archiwum gwarantującym
dostarczenie dokładnie raz (exactly-once).

## Dostarczanie aktualizacji systemowej Linux {#linux-system-delivery}

Zarejestrowany host Linux może odebrać kwalifikowanego operatora oraz plan
hosta w czasie, gdy jego bieżące usługi nadal działają. Traktuj dostarczenie
i aktywację jako osobne zatwierdzenia. Korzystaj z konta administratora i
zachowaj oryginalne identyfikatory skrzynek (inbox ID), skróty manifestów oraz
przeglądy dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Polecenie odczytuje rekord kontrolera bez nawiązywania kontaktu z węzłem. |
| Dopuszczenie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogowy oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | Operacja `review` zwraca skrót. Operacje `install` i `inspect` wymagają tego skrótu oraz oryginalnego manifestu. Budżety woluminów przed transferem i po rozpakowaniu rezerwują `runtimeReserveBytes` (1/64 pojemności, 1–8 GiB) oraz miejsce na archiwum, weryfikator, źródła, kopię i zaokrąglenia na ścieżkach `/root` oraz `/root/.omnitron-maintenance/runtime/releases`. Potwierdzone odrzucenia spowodowane brakiem rezerwy przed kopiowaniem utrwalają stan `runtime-copy-refused` (`copy-refused.json`, audyt `refused-before-copy`); puste gniazdo o nieznanym wyniku utrwala stan `passive-receiver-vacancy` (`replayAuthorized: false`). Użyj `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` z niezależnym zainstalowanym inspektorem, aby dokończyć nierozstrzygniętą instalację pasywnego odbiornika bez ponawiania oryginalnej instalacji. Instalacja pozostawia wybór środowiska uruchomieniowego bez zmian. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z operacji `review`. Użyj go dla `operator` lub `plan`, a także do późniejszych operacji `inbox-status` lub `inspect`. Przygotowanie katalogu jądra (`stageCatalogRuntime`) ponownie wykorzystuje zachowany plik `runtime.tgz` zweryfikowanego pasywnego odbiornika przez stdin bez ponownego przesyłania identycznych bajtów. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki **planu**, jej manifestu, przeglądu odbiorcy oraz rewizji natywnego wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczbę aplikacji i kontenerów. |
| Obserwacja lub zapieczętowanie bezpośredniego przełączenia | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` weryfikuje zachowane podglądy środowiska uruchomieniowego oraz zapisany rozruch wycofywania (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` zwraca w razie niepowodzenia jeden ograniczony plik diagnostyczny `refusal-<hostReview>-<uuid>.json` bez powtarzania etapu prepare; `observe-external --review <sha256>` uzgadnia niezależnie zakończoną instalację bezpośrednią w ramach niepodjętego planu w schemacie 5 przy użyciu zaakceptowanego przez host skrótu potwierdzenia `runtime update status --journal`; `system-seal` (lub `xec update seal-deploy`) pieczętuje niepotwierdzone przygotowanie bezpośrednie za pomocą niezależnego zweryfikowanego operatora bez uruchamiania podmiany. |
| Para menedżera użytkownika Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Rejestracja tylko do odczytu (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), umieszczenie archiwum kwalifikowanego operatora menedżera użytkownika (`xec host-operator --user-pair`), obserwacja i dostarczenie planu `userDeploymentPolicy` w schemacie 1 oraz wykonanie lub obserwacja zatwierdzonego rezydentnego polecenia pary użytkownika (`xec update deploy <policy>` z `kind: 'user'`). |

Powyżej podano nazwy poleceń. Sprawdź wymagane argumenty przy użyciu flagi
`--help` przypiętego CLI. Tylko operacja `apply` przejścia może zażądać
przejrzanego przełączenia. Zarówno `apply`, jak i `recover` wymagają
oryginalnego skrótu przygotowania w `--review`, oprócz skrótu odbiorcy w
`--recipient-review`.

Do nienadzorowanej bezpośredniej podmiany na zimno A→C wszystkich trzech ról w
systemie Linux z systemd (w tym systemd 249, z dosłownymi argumentami
`systemd-run`) użyj `xec update deploy <policy>` lub
`xec update host-auto <policy>`, gdy kandydat C ogłasza
`directPairRestartProtocol: 1` (kwalifikowany w Node `22.23.4` lub `24.10.0`
przy dwóch kolejnych natywnych potwierdzeniach kompilacji `[A, C]`, z próbą
automatycznego wycofania po 3 nieudanych kontrolach stanu w ciągu co najmniej
30 s). Polecenie `xec update deploy` utrwala `acceptedUnits` (odciski SHA-256
jednostek owner/guardian) w `operation.json` na potrzeby kolejnej rejestracji
polityki, obsługuje `releaseTrees` w polityce do weryfikacji zatwierdzonych
relokacji drzew aplikacji przed etapem staging, przy akceptacji oraz podczas
wycofywania, a także usuwa wyłącznie zweryfikowane duplikaty `runtime.tgz` ze
skrzynki po trwałej akceptacji (podczas gdy zwykłe kolejne instalacje
odbiornika z `receiverRetentionProtocol: 1` wycofują wyłącznie duplikaty
`source/` i `runtime.tgz` z poprzedniego przesłania w ramach dzierżawy, gdy
pozostaje wystarczający budżet RPC — nigdy podczas operacji `inspect`). Przed
transferem dużych artefaktów sprawdź przydzielone zużycie dysku na hoście za
pomocą `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(generuje Pipeline tylko do odczytu sprawdzający przypięcie SSH przed
uruchomieniem ograniczonego polecenia GNU `du` z priorytetem bezczynności). W
przypadku hostów z menedżerem użytkownika Linux (`kind: 'user'`) sprawdź
zarejestrowany host w trybie tylko do odczytu poleceniem
`omnitron --json fleet rollout user-enrollment <file>`, dodaj do rejestru
zweryfikowane archiwum operatora w
`$OMNITRON_HOME/user-pair-operators/<review>` za pomocą
`xec host-operator <commit> ... --user-pair`, a następnie uruchom
`xec update deploy <policy>`, aby w ramach jednego przeglądu przeprowadzić
staging backendu, wstrzymanie, weryfikację i odblokowanie bramy przypiętej do
wydania i odbiorcy (`omnitron stack maintenance --user-hold <hex>`), przekazanie
rezydentnej pary użytkownika (`verifyManagedBoot`) oraz wycofanie po
akceptacji co najwyżej jednej nieopublikowanej kopii `.install-<token>`
należącej do wcześniej wycofanego, nieaktywnego instalatora. Użyj
`xec update fetch <commit> ... --baseline-catalog <file>`, aby oddzielić
pobieranie archiwów od blokad odczytu względem przejrzanego pliku
`NATIVE.json`, `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`,
aby zapieczętować niepotwierdzone przygotowanie bezpośrednie bez jego
ponawiania, `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`,
aby wycofać nieaktualną pozycję `pending: 'prepare'` z lokalnego dziennika po
zaakceptowanej instalacji bezpośredniej lub zweryfikowanej historycznej
relokacji (nigdy dla niepewnej operacji apply), oraz `xec host-client`, aby
wygenerować skrypt uruchamiający o uprawnieniach `0700`, który zrzeka się
uprawnień root przez `runuser` na rzecz wybranego CLI konta usługi.

**W razie utraty odpowiedzi** zachowaj tę samą skrzynkę. W przypadku
instalacji odbiornika użyj `receiver inspect`. Dla dostarczenia pasywnego
porównaj `delivery inbox-status` z `delivery inspect`. Dla przejścia sprawdź
`system-transition status` / `observe` oraz oryginalne potwierdzenia instancji
i operatora przed rozważeniem odzyskiwania. Wysłanie kolejnego żądania apply
może przerwać przełączenie, które jest już w toku.

### Gdzie host przejmuje kontrolę {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` weryfikuje
zarejestrowany punkt końcowy, konto i fizyczną instancję przed odebraniem
plików; `omnitron service receiver-completion` oraz
`omnitron service receiver-retention` obsługują finalizację pasywnego
odbiornika i czyszczenie poprzedniego przesłania;
`omnitron service system-preview` odczytuje na koncie usługi zarówno zachowane
podglądy środowiska uruchomieniowego, jak i zapisane kontrole rozruchu
wycofywania; natomiast `omnitron service system-transition` (`prepare`,
`apply`, `recover`, `observe-prepare`, `observe`, `reconcile`,
`review-forward`, `resume-forward`, `verify-forward`) nadzoruje przejrzane
przejście pary systemd (przy czym ukryte polecenie `omnitron service system-seal`
pieczętuje niepotwierdzone przygotowania bezpośrednie). W przypadku hostów z
menedżerem użytkownika Linux `omnitron service user-enrollment` (tylko do
odczytu), `omnitron service user-operator`, `user-pair-prepare`,
`user-pair-import`, `user-pair` (`execute`, `observe`) oraz ukryty worker
`omnitron service user-pair-maintenance` obsługują rejestrację tylko do
odczytu, umieszczenie operatora w ramach dzierżawy, powiązanie planu, blokady
bramy oraz jednorazowe wykonanie. Uzgadnianie po stronie hosta pozwala
skontrolować przerwaną operację. Rozruch w przód po zewnętrznej podmianie
wymaga osobnego skrótu `review-forward`.
`omnitron service system-transition-worker` to ukryty worker uruchamiany przez
mechanizm przejścia. Nie wywołuj go ręcznie.

Szczegóły dotyczące danych wejściowych kwalifikacji, warunków dopuszczenia,
polityk pojemności replik oraz procedur odzyskiwania znajdziesz w dokumentach:
[przewodnik aktualizacji hosta 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
[przewodnik finalizacji odbiornika](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
[przewodnik wdrażania](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md)
oraz [przewodnik pojemności klastra](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md).

### Pojemność klastra i kroczące dopuszczanie {#cluster-capacity-and-rolling-admission}

Zadeklaruj opcjonalne pole `capacity` (`StackCapacity`) dla stosu w
`omnitron.config.ts`, aby obliczyć wymaganą liczbę replik
(`serving + reserveNodes` na podstawie szczytowej liczby połączeń, szczytowej
liczby żądań na sekundę i zapasu) oraz opcjonalny minimalny koszt hosta.
Kroczące wdrożenia klastrowe zatrzymują się automatycznie, jeśli pozostanie
mniej niż `required - 1` innych gotowych hostów (z obserwacjami nie starszymi
niż `<= 30s`), nadają priorytet właścicielowi migracji, a następnie
potwierdzonym pustym lub zatrzymanym gniazdom, oraz przypinają przydział bazy
danych Redis w skali całego stosu przed wyborem na poziomie pojedynczego węzła.
Inspekcję i przygotowywanie nowych zasobów wykonasz poleceniem
`omnitron topology capacity <project> <stack> [--draft]`.

## Wzorce wieloregionowe {#multi-region-patterns}

Dla każdego niezależnego regionu używaj osobnego identyfikatora klastra i
osobnej bazy autorytetu. Wspólna płaszczyzna sterowania obejmująca wiele
regionów wymaga, aby każdy uczestnik mógł połączyć się z tą samą zapisywalną
repliką główną (primary) w ramach swojego budżetu dzierżawy. Węzły
administrowane niezależnie mogą korzystać z inwentarza i replikacji floty bez
dołączania do klastra.

## Utrata łączności i przełączanie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczny autorytet, gdy odnowienie nie powiedzie
się lub upłynie lokalny termin ważności. Worker, który nie może odczytać
autorytatywnej repliki głównej, odrzuca nowy efekt zatrzymania. Replika
zapasowa do odczytu (standby) nie może autoryzować zatrzymania. Po
odtworzeniu bazy danych porównaj przywróconą historię dzierżaw z epokami
zaakceptowanymi przez odbiorców. Starsza epoka lub kolidująca inkarnacja w tej
samej epoce wymaga uzgodnienia. Zachowaj dotychczasowych właścicieli aplikacji
i sprawdź potwierdzenia węzłów przed ponowieniem częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdzenie stanu klastra | `omnitron cluster status` |
| Zrzeczenie się bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Rejestracja węzła | `omnitron node add --name N --host H ...` |
| Sprawdzenie wszystkich węzłów | `omnitron node check` |
| Lista członków floty i blokad | `omnitron fleet list` |
| Nałożenie blokady przydziału (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Wznowienie członka w stanie drain | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Odłączenie niedostępnego członka w stanie drain (administrator) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Łączność dla pojedynczego węzła | `omnitron node check <id>` |
| Ćwiczenie dostarczania alertów | `omnitron node alert-drill <node> [--reconnect]` |
| Uzgadnianie metryk workera | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako upoważnienia do późniejszej operacji.** Wymagaj
  aktualnej epoki w transakcji bazodanowej lub po stronie zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.** Wszyscy
  pretendenci muszą korzystać z jednego zapisywalnego źródła autorytatywnego, którego odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania między węzłami z dzierżawami PostgreSQL.** Przenieś wszystkich
  włączonych uczestników zgodnie ze zweryfikowanym planem przed dopuszczeniem skoordynowanej pracy.
- **Usuwanie wygasłych wierszy dzierżawy.** Resetuje to epoki fencingowe; zwalniaj
  własność bez kasowania jej historii.
- **Nieograniczone oczekiwanie na pulę/blokady.** Skonfiguruj skończone limity czasu
  pobrania połączenia z puli; operacje dzierżawy już ograniczają czas zapytań SQL i oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskim opóźnieniu.** To replikacja
  wsadowa z nominalnym interwałem pobierania przez mastera wynoszącym 15 s. Do koordynacji
  między demonami w czasie rzeczywistym używaj bezpośredniego RPC do odpowiedniej
  usługi.
- **Edytowanie pliku `data/daemon-state.db` na węźle slave z oczekiwaniem propagacji zmian.**
  Węzły slave są podrzędne względem konfiguracji mastera. Zmiany zostaną nadpisane przy
  następnej synchronizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce
  klastra w architekturze
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referencja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
