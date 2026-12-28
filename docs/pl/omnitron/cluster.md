---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster i flota"
description: "Wielowęzłowy Omnitron — wybór lidera, replikacja stanu, operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "055ccf3782ad1d41"
---

# Klaster i flota {#cluster-fleet}

Gdy uruchamiasz system Omnitron na więcej niż jednym węźle, ich pracę
koordynują dwa podsystemy: **klaster** (wybór lidera, spójność płaszczyzny
sterowania) oraz **flota** (inwentarz węzłów, zapytania międzywęzłowe).

Ta strona omawia oba podsystemy. Operatorzy środowisk jednowęzłowych mogą ją pominąć — żaden
z tych mechanizmów nie działa bez ustawienia `cluster.enabled: true` ani bez
zarejestrowanych węzłów floty.

Zweryfikowano względem `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do pojęć owner, guardian, topologii węzłów oraz terminologii
Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ------- | --------- | -------------------- |
| Klaster | Lider / obserwator (follower) w niewielkim zbiorze demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, operacje międzywęzłowe we flocie | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Replikacja wsadowa między demonami | `OmnitronSync` |

Demon w roli `role: master` stanowi płaszczyznę sterowania. Demon w roli
`role: slave` działa autonomicznie i synchronizuje stan z powrotem do węzła master przez
`OmnitronSync`. Opcjonalna koordynacja klastra obserwuje bieżącego dzierżawcę w bazie danych poprzez
`OmnitronCluster`; nie przenosi ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Rozwiązanie |
| ------------ | ----------- |
| Pojedyncza maszyna, brak wymagań HA | Żadne z powyższych — domyślna rola `role: master`, bez klastra |
| Wiele maszyn, brak koncepcji lidera (każdy demon niezależny) | Flota — rejestruj węzły i wykonuj zapytania między nimi |
| Wiele kontrolerów wymagających współdzielonej obserwacji autorytetu | Opcjonalna koordynacja oparta na dzierżawie PostgreSQL; efekty zewnętrzne nadal wymagają mechanizmu fencingu po stronie odbiorcy |
| Środowisko wieloregionowe z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym masterem | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z autorytetem PostgreSQL {#postgresql-authoritative-coordination}

Klasa `LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` przechowuje tożsamość kontrolera, nową inkarnację dla
każdego czasu życia procesu, trwałą dziesiętną epokę oraz czas wygaśnięcia mierzony przez PostgreSQL.
Migracja `016_cluster_lease` tworzy tę tabelę poprzez fasadę migracji systemu Omnitron.
Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to wcześniejszą implementację wyboru równorzędnego (peer-election). `requestVote` oraz
`leaderHeartbeat` nie są już metodami RPC. Zdalny klient nie może ogłosić się
liderem, zmienić kadencji ani stłumić wyborów. Wszystkie pozostałe metody RPC klastra
wymagają uwierzytelnionego autorytetu.

Pozyskanie i odnowienie dzierżawy są zatwierdzane synchronicznie. Kandydaci serializują dostęp przez ten
sam wiersz bazy danych; zwolnienie dzierżawy zachowuje numer epoki zamiast go usuwać.
Nowy właściciel otrzymuje wyższą epokę. Wygasłe przyznanie nie może zostać odnowione, a poprzedni
właściciel nie może zwolnić dzierżawy swojego następcy. Łańcuchy dziesiętne zachowują numery epok powyżej
bezpiecznego zakresu liczb całkowitych w języku JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy kandydaci muszą korzystać z tej samej bazy danych z prawem zapisu. Jej polityka odzyskiwania i przełączania awaryjnego
musi zachowywać zatwierdzone epoki. Jest to koordynacja oparta na bazie danych, a nie
niezależne kworum Raft ani replikowany dziennik poleceń Omnitron.

### Autorytet i fencing efektów {#authority-and-effect-fencing}

Worker dopuszcza zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu podpisu Ed25519
kontrolera oraz odczytaniu bieżącej dzierżawy na podstawowej instancji PostgreSQL z prawem zapisu.
Podpisany plan wiąże zarejestrowany klaster i węzeł, źródłowy projekt i stos, rewizję
właściciela (owner), generacje aplikacji, niezmienne identyfikatory kontenerów oraz czas wygaśnięcia. Worker
zapamiętuje najwyższą zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza autorytet
pomiędzy zatrzymaniem aplikacji, wycofaniem infrastruktury i usunięciem kontenerów.
Utrata dzierżawy może pozostawić stos zatrzymany częściowo. Przed kontynuowaniem sprawdź wynik dla każdego węzła i uzyskaj świeży
plan od bieżącego lidera. Prace dopuszczone przed przeniesieniem mogą zostać
dokończone. Nieosiągalny węzeł pozostaje niepotwierdzony.

Do efektów realizowanych w ramach tej samej transakcji PostgreSQL użyj `PostgresLeaseStore.withLease`.
Protokół odbiorcy obsługuje operacje `stack.stop` oraz `stack.resume-installed`.
Odzyskiwanie wiąże ostatnie zatrzymanie węzła, generacje aplikacji, zachowane wydanie, konfigurację
uruchomienia i rozmieszczenie z nową podpisaną operacją. Każdy węzeł sprawdza aktywną
dzierżawę przed otwarciem swojego procesu owner oraz przed zleceniem każdego uruchomienia. Uruchomienie już
dopuszczone może zakończyć się mimo przekazania przywództwa. Kolejne uruchomienia wymagają bieżącego
autorytetu. Plan odzyskiwania ma pięciominutowe okno dopuszczenia. Nowe wdrożenia oraz provisionowanie infrastruktury wymagają osobnych adapterów
odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications). Przełączanie awaryjne ze stanem (stateful failover) dodatkowo
wymaga bariery fencingowej egzekwowanej przez usługę danych. Zobacz [bramki wdrożeniowe](./release-readiness.md).

Kontroler ogranicza lokalną świeżość jeszcze **przed** wysłaniem żądania do bazy danych, używając
czasu monotonicznego oraz zegara ściennego do wykrywania uśpienia hosta. Opóźniona odpowiedź
nie może rozpocząć nowego pełnego okresu ważności. Awaria bazy danych, utrata odnowienia lub wygasłe
potwierdzenie sprawiają, że kontroler staje się obserwatorem (follower). Oczekujące żądania nie mogą go reaktywować
po zamknięciu ani po ustąpieniu zleconym przez operatora.

### Rejestracja kontrolera lub workera {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` we współdzielonej bazie danych autorytetu.
Skonfiguruj w środowisku usługi demona zmienną `OMNITRON_CLUSTER_DATABASE_URL`.
Nadaj kontrolerom uprawnienia `SELECT`, `INSERT` i `UPDATE` dla tabeli `titan_database_leases`.
Workery wymagają jedynie `SELECT`. Zdalne połączenia wymagają `sslmode=verify-full`.
Stosuj politykę przełączania awaryjnego bazy danych, która zachowuje potwierdzone zapisy dzierżaw.

Ustaw następujące pola w prywatnym pliku `$OMNITRON_HOME/config.json` instancji.
Użyj tego samego identyfikatora klastra u wszystkich uczestników oraz unikalnego, stabilnego identyfikatora odbiorcy dla każdej
instalacji. Przypnij pasujące `nodeId` każdego celu w jego topologii stosu. Adres węzła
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
heartbeat. Kontrolery potrzebują również lokalnej tożsamości we flocie na potrzeby wyboru lidera. Trwała
rejestracja workera odrzuca brakującą konfigurację lub inną tożsamość przy restarcie.
Zwykłe floty z pojedynczym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Uprawnienia | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna autorytetu, epoka, obserwowany lider i świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie tej epoki i odczekanie jednego interwału dzierżawy przed ponownym ubieganiem się o rolę |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Informacja, czy ten kontroler ma obecnie potwierdzone, świeże przyznanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w polu `fencedOperations`.
W automatyzacji używaj polecenia `omnitron --json cluster status`. Pole `participant` rozróżnia
kontroler, zarejestrowanego workera i samodzielnego demona. Workery zgłaszają swoją zarejestrowaną
tożsamość. Starszy węzeł równorzędny bez usługi diagnostyki zwraca nieznane uczestnictwo
oraz niezerowy kod wyjścia CLI. Kontrola wstępna odzyskiwania (recovery preflight) sprawdza możliwości właściciela procesu
oraz zachowane dowody osobno.
`term` to dziesiętny łańcuch epoki lub `null`, gdy nie zaobserwowano żadnego autorytetu.
Wygasła obserwacja nie ma pola `leaderId`. Dawne pole `votedFor` zostało usunięte.
CLI zwraca ten sam autorytet i te same przyczyny, które trafiają do diagnostyki węzła w Console.

Jeśli zwolnienia dzierżawy nie można potwierdzić, operacja step-down zgłasza błąd; lokalny
kontroler pozostaje zdegradowany, a dzierżawa w bazie danych wygasa w normalnym trybie. Nigdy nie
twierdzi, że inny kontroler już przejął rolę. Zamknięcie procesu również
unieważnia oczekujące wyniki pozyskania/odnowienia przed zwolnieniem autorytetu.

### Granica aktualizacji {#upgrade-boundary}

Przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt wycofania
przed zastąpieniem backendu. Istniejące procesy master/slave nie wymagają włączonej
koordynacji klastra. Nie mieszaj starszych kontrolerów wyboru równorzędnego z kontrolerami dzierżawy
w aktywnej płaszczyźnie sterowania: wyłącz starszy mechanizm wyboru na wszystkich jego
uczestnikach przed dopuszczeniem nowego trybu koordynacji. Sama ta zmiana
ani nie przenosi działających obciążeń, ani nie dowodzi bezpieczeństwa przełączania awaryjnego ze stanem.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy narzędzie śledzące skróty konfiguracji, gdy uruchamianie klastra na kontrolerze powiedzie się.
Narzędzie to udostępnia funkcje pomocnicze do porównywania i synchronizacji. Automatyczna dystrybucja
plików ekosystemu między kontrolerami nie jest wpięta w proces uruchamiania demona. Wdrażaj
sprawdzone deklaracje na każdym kontrolerze niezależnie.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Jest to pojęcie odrębne od klastrów. Flota to dowolny zbiór zarejestrowanych węzłów;
nie wymagają one wyboru lidera.

| Metoda | Uprawnienia | Efekt |
| ------ | ----------- | ----- |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według identyfikatora |
| `getSummary()` | viewer | Zagregowany stan zdrowia, liczniki |
| `registerNode(registration)` | operator | Dodanie węzła do floty |
| `removeNode({nodeId})` | operator | Usunięcie |
| `setRole({nodeId, role})` | operator | Awansowanie / degradacja |
| `drainNode({nodeId})` | operator | Odprowadzenie obciążeń z tego węzła |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Żywotność floty {#fleet-liveness}

Harmonogram węzła master aktualizuje swój własny zarejestrowany wiersz w skonfigurowanym interwale kontroli stanu. Zdalny stan zdrowia i łączność pochodzą ze sprawdzeń wobec zarejestrowanych węzłów oraz uwierzytelnionych obserwacji sieci mesh. Wywołujący nie może zaktualizować żywotności dowolnego węzła przez samo podanie jego identyfikatora.

Próg wykrywania niedostępności floty jest sterowany przez
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty utrzymuje rejestr działający na żywo; `OmnitronNodes` przechowuje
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

### Paski dostępności {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca
historyczny stan zdrowia pogrupowany w przedziały czasowe. Aplikacja webowa używa
tego do wyświetlania zielonych, żółtych i czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| -------- | ----------------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział podaje dostępność ping / omnitron jako wartość procentową `0.0–1.0`.
(Worker monitora stanu demona utrzymuje dłuższe okno retencji —
`retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ale te ustawienia regulują
przechowywanie wyników sprawdzeń, a nie domyślne grupowanie tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły podrzędne (slave) lokalnie zbierają
metryki, logi, ślady (traces) oraz zdarzenia alertowe. Węzeł główny (master) pobiera
paczki danych co 15 sekund przez uwierzytelnione połączenie Netron, przetwarza je,
a następnie potwierdza przyjęte, zduplikowane lub jawnie odrzucone identyfikatory.
Wpisy, których przetwarzanie się nie powiodło, pozostają jako oczekujące.

| Metoda | Działanie |
| ------ | --------- |
| `drainBuffer({limit?})` | Po stronie węzła podrzędnego: pobiera oczekujące dane bez czekania na okresową synchronizację |
| `ackDrained({ids, receipt?})` | Atomowo zwalnia identyfikatory i zapisuje ich wynik jako zatwierdzony, odrzucony lub niezweryfikowany |
| `getSyncStatus()` | Zmierzone bajty i wiek kolejki, trwała historia potwierdzeń odbioru, ciągły postęp oraz odnotowane straty |

W przypadku zachowanej historii użyj metod `readUnverifiedMetrics` oraz `acknowledgeReconciliation`
za pośrednictwem [uzgadniania po stronie kontrolera](#reconcile-historical-metric-receipts).
Przeznaczone wyłącznie do komunikacji maszynowej metody `issueAlertDrill` oraz `inspectAlertDrill`
obsługują stronę workera w ramach [ćwiczenia dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

Dla zarejestrowanych węzłów kontroler zawsze otwiera tunel Xec SSH do demona i przekazuje swój token typu bearer wyłącznie do numerycznego gniazda nasłuchującego loopback. Sam osiągalny publiczny port TCP pozwala jedynie na sprawdzenie żywotności (liveness probe). Wbudowany mechanizm nawiązywania połączeń mesh (mesh dialer) wystawia dla każdego węzła pięciominutowe poświadczenie `service_role`. Odnawia je na tym samym połączeniu równorzędnym Netron na 30 sekund przed wygaśnięciem, łącząc równoległe wywołania oraz odczyty sygnału heartbeat. Tunel SSH i trwające operacje pozostają nienaruszone. Węzeł przy każdym wywołaniu niezależnie weryfikuje podpisaną tożsamość oraz jej termin ważności.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie blokuje wysłanie oczekującej operacji i nawiązuje nowe połączenie ze świeżym poświadczeniem; nie ponawia ono mutacji aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, natomiast przekroczenie czasu transportu nie uznaje sekretu za błędny. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError` bez ujawniania treści samych poświadczeń. CLI oraz Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Podczas wdrażania wygasania tokenów na poziomie pojedynczego wywołania zaktualizuj węzeł główny przed węzłami podrzędnymi: starsze instancje master nie potrafią odnowić tożsamości przyjętego węzła równorzędnego. Niestandardowy dialer może dostarczać `refreshCredential` oraz `expiresAt`; poświadczenia nieodnawialne wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie pozwala sprawdzić żywotność, lecz nie umożliwia replikacji.

Uwierzytelnianie sieci mesh wymaga od zdalnego demona potwierdzenia podmiotu `service_role` ze skończonym czasem ważności. Polecenie ping potwierdza jedynie osiągalność. Odczyt wersji wydania na potrzeby dopuszczenia węzła, odpytywanie skrzynki nadawczej (outbox) oraz wydawanie poleceń wymagają uwierzytelnionego partnera. Wiele zarejestrowanych identyfikatorów węzłów wskazujących na ten sam adres demona sprawia, że adres ten pozostaje niedostępny do sterowania do czasu jednoznacznego uporządkowania wpisów w rejestrze.

Wdrożenia stosów korzystają z identycznego adresu hosta demona, portu oraz opcjonalnego identyfikatora węzła, jakie zapisano w rejestrze dla sieci mesh. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie jeszcze przed wysłaniem połączenia SSH.

Podczas inicjowania SSH porównaj zaobserwowany odcisk klucza hosta z niezależnie zweryfikowaną kopią przed jego zatwierdzeniem. Automatyzacja używa przypiętego klucza (pin) dla dokładnie tego hosta, portu SSH i użytkownika. Bez przypięcia Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` na koncie kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim otrzyma poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Zaprojektowana z myślą o replikacji **docelowo spójnej** (eventually consistent):
- Węzły podrzędne buforują włączone kategorie danych w lokalnej bazie SQLite w trybie WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może wymusić usunięcie najstarszych niedostarczonych wpisów; takie straty są odnotowywane.
- Pobieranie przez węzeł główny jest wznawiane po ponownym uwierzytelnionym połączeniu; nieudane wpisy pozostają w buforze.
- Ponawianie połączenia wykorzystuje wykładnicze opóźnienie (exponential backoff); procesy aplikacji działają nadal niezależnie.
- Paczki idempotentne — bezpieczne do ponowienia.
- Rozwiązywanie konfliktów: w przypadku konfiguracji wygrywa znacznik czasu węzła głównego; dane z węzłów podrzędnych są wyłącznie dopisywane (append-only).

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

Gdy węzeł główny jest offline, aplikacje na węzłach podrzędnych działają niezależnie.
Replikacja przechowuje dane do wysokości skonfigurowanego budżetu bufora. Po powrocie
węzła głównego oczekujące dane są opróżniane w kolejnych cyklach; status zachowuje
również dowody ewentualnych strat.

### Oddzielny odczyt połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz widok szczegółów węzła w Console stosują tę samą
interpretację za pośrednictwem bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/omnitron/sync-reading`:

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

Połączony kanał RPC potwierdza osiągalność, a nie replikację. Zanim węzeł główny
zaraportuje postęp, wymagany jest świeży status. Pusta kolejka jest opróżniona;
niedawne potwierdzenie przy młodej kolejce oznacza bieżące nadążanie. Stare oczekujące
dane oznaczają nadrabianie zaległości, a kolejka bez niedawnego potwierdzenia jest
opóźniona. Czasy trwania są mierzone na węźle źródłowym, aby rozbieżność zegarów
hostów nie generowała pozornego opóźnienia.

Nowe węzły raportują dokładną liczbę bajtów ładunku UTF-8. Pole `bufferSize` obejmuje
oczekujące ładunki; `retainedBufferSize` uwzględnia również zwolnione wpisy czekające
na retencję. Żadna z tych wartości nie odzwierciedla rozmiaru plików SQLite, jej
indeksów ani dziennika WAL w systemie plików. Singleton utrzymywany przez wyzwalacze
transakcyjne w połączeniu z wyszukiwaniem po indeksach dostarcza status bez
skanowania całej kolejki przy każdym odpytaniu. Starsze schematy korzystają
z rozwiązania awaryjnego opartego na pomiarze.

Opcjonalny obiekt `evidence` przetrwa wymianę demona oraz zwykłą retencję:

| Pole | Znaczenie |
| ---- | --------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; dla wcześniejszych danych nie wnioskuje się żadnych gwarancji |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągły numer sekwencyjny, który nie oczekuje już w kolejce; może obejmować odrzucenia lub usunięcia z powodu limitów |
| `committedThrough` | Ciągłe trwałe potwierdzenia odbioru ładunku od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Wpisy potwierdzone pierwotnym zatwierdzeniem w bazie danych lub późniejszym uzgodnieniem powiązanym z ładunkiem |
| `discardedRows` | Trwale odrzucone rekordy wycofane z kolejki oczekujących po zapisaniu faktu odrzucenia |
| `unverifiedRows` | Zwolnione wpisy bez trwałego dowodu zapisu ładunku |
| `evictedRows` | Niedostarczone wpisy usunięte przez lokalne limity bufora |
| `lastCommittedAt`, `lastLossAt` | Trwałe znaczniki czasu dla potwierdzonych zatwierdzeń oraz znanych strat |
| `reconciliation` | Późniejsze `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje tę zapisaną epokę od `firstTrackedId`.
Starsze zbuforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiornik
pochodzi sprzed wprowadzenia rozliczania potwierdzeń. Brak tej wartości nie przesądza
ani o trwałym zapisie, ani o stracie; znajdują się one poza tą granicą uzgadniania
i nie są po cichu certyfikowane.

Pola sekwencyjne są łańcuchami znaków, co zachowuje precyzję liczb całkowitych.
Granica ustawiona przed pierwszym śledzonym wpisem oznacza, że nie potwierdzono
jeszcze żadnego ciągłego odbioru. Liczniki odnoszą się do wskazanej epoki śledzenia.
Straty pozostają widoczne nawet wtedy, gdy kolejka stanie się pusta; restart ani
cykl retencji nie mogą ich wymazać.

Węzeł główny zapisuje wynik każdego potwierdzenia w tej samej transakcji co same
dane. Utracona odpowiedź oraz powtórzona paczka zachowują ten wynik: wcześniejsze
odrzucenie nigdy nie staje się zatwierdzonym duplikatem. Jeśli zapisanie odrzucenia
się nie powiedzie, źródło pozostawia dany wpis jako oczekujący. Począwszy od
migracji `015_persistent_metrics`, metryki są zapisywane przez adapter PostgreSQL
platformy Titan w tej samej transakcji. Pomyślne potwierdzenia dowodzą więc trwałego
zapisu danych pakietu oraz powiązanego wpisu w księdze potwierdzeń. Oryginalny
znacznik czasu pomiaru oraz uwierzytelniony węzeł źródłowy zostają zachowane.

Na zaktualizowanych demonach podrzędnych adapter SQLite platformy Titan zapisuje
historię wykresów oraz skrzynkę nadawczą replikacji w jednej transakcji. Nieudany
zapis do skrzynki nadawczej wycofuje obie operacje; ponowienia z tymi samymi
identyfikatorami próbek nie kolejkują duplikatów. Zastępuje to znacznik odpytywania
(watermark), który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa
niedostarczonych wpisów ze skrzynki nadawczej.

Historyczne `unverifiedRows` nie są automatycznie promowane przez aktualizację.
Starsze miejsce docelowe działające w pamięci mogło odebrać wartości bez trwałego
zapisania ich oryginalnych próbek. Starsze węzły mogą od razu otrzymywać nowe trwałe
potwierdzenia odbioru, lecz wymagają własnej aktualizacji backendu, aby zyskać
atomową lokalną skrzynkę nadawczą. Limity bufora i liczniki znanych strat nadal
obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń odbioru metryk {#reconcile-historical-metric-receipts}

Użyj polecenia `omnitron --json node reconcile <node>`, aby sprawdzić zachowane,
zwolnione wpisy metryk. Dodaj flagę `--restore`, gdy zamierzasz naprawić zidentyfikowaną
historię. Strony są ograniczane liczbą wpisów i bajtów, utrwalają epokę i granicę
źródła oraz zwracają kursor oparty na kluczu (keyset cursor). Zwykłe zbieranie
danych i replikacja działają dalej niezależnie.

Próbka pasuje wyłącznie wtedy, gdy zgadzają się jej nazwa metryki, aplikacja,
węzeł źródłowy, etykiety, oryginalny znacznik czasu oraz wartość. Przepróbkowane
wykresy nie stanowią dokładnych próbek źródłowych. Ponowne użycie tożsamości
z inną treścią powoduje niepowodzenie transakcji. Brakująca historia jest odtwarzana
przy użyciu tej samej stabilnej tożsamości próbki oraz adaptera PostgreSQL platformy
Titan co przy standardowym przyjmowaniu danych. Odtworzenie starego punktu nie
nadpisuje najnowszej wartości wskaźnika (gauge).

Dziennik `sync_reconciliations` na węźle głównym zapisuje nowy dowód `present`
lub `restored`, skrót (hash) ładunku, tożsamość próbki, epokę źródła, pierwotny
wynik z księgi potwierdzeń, identyfikator potwierdzenia oraz czas weryfikacji.
Odtworzone próbki, dowody i liczniki podsumowujące są zatwierdzane wspólnie.
Pierwotna deklaracja `sync_ingested` zostaje zachowana: dzisiejsza naprawa nie
dowodzi, że starszy odbiornik trwale zapisał dane podczas pierwotnego dostarczenia.

Po stronie źródła dowód musi odpowiadać nadal zachowanemu, niezmiennemu ładunkowi
oraz epoce. Jego dziennik, zmniejszenie wartości `unverifiedRows` i zwiększenie
`committedRows` są zatwierdzane w jednej transakcji SQLite WAL/FULL. Potwierdzenie
rezerwuje blokadę zapisu SQLite przed odczytaniem migawki źródła, dzięki czemu
równoległe bieżące przyjmowanie danych nie unieważni odroczonego podniesienia
operacji odczytu do zapisu. Oryginalne wartości `syncOutcome` oraz `syncedAt`
pozostają bez zmian. Powtórzone strony i utracone odpowiedzi nie mogą zliczyć ani
odtworzyć tego samego wpisu dwukrotnie. Po wystąpieniu błędu ponów zapytanie z tym
samym kursorem; nie jest potrzebny reset kolejki ani przywracanie bazy danych. Inne
kategorie, usunięte ładunki, odrzucone wpisy, sprzeczna zawartość oraz inna epoka nie
mogą być certyfikowane tą ścieżką odzyskiwania metryk.

Opcjonalny dziennik posiada własną historię `sync_reconciliation_migrations` z sumami
kontrolnymi, wykorzystującą publiczny mechanizm uruchamiania migracji Omnitron przez
Titan/Kysera. Dodaje on dwie tabele i pozostawia główny rejestr bez zmian. Zweryfikowany
worker zbudowany z tego samego kodu może uzgodnić starszy węzeł równolegle z jego
działającym demonem, bez zmiany właściciela aplikacji ani jednostek serwisowych.
Przypnij i zweryfikuj wersję workera, użyj istniejących natywnych zależności węzła
oraz przetestuj najpierw ponowne otwarcie jego bazy danych za pomocą starszego
środowiska uruchomieniowego. Standardowe CLI korzysta z RPC i nigdy nie instaluje
workera niejawnie.

Odtwarzanie respektuje parametr `monitoring.metrics.historyMaxAge`; wcześniej
zatwierdzone dane usunięte po upływie retencji nie są po cichu przywracane. Dowód
rejestruje przeszłe zatwierdzenie, a nie bezterminowe przechowywanie ładunku ani
dostępność repliki czy kopii zapasowej. Dzienniki dowodów przechowują skróty (hashe)
i tożsamości niezależnie od retencji wykresów i kolejki, bez pełnych ładunków.
Dopóki pozostaje jakakolwiek nierozwiązana luka historyczna lub odnotowana strata,
ciągła granica pozostaje zachowawcza i może utrzymać się na swoim dotychczasowym
poziomie. Przesuwa się poza ten obszar niepewności dopiero wtedy, gdy wszystkie
luki zostaną rozliczone i nie pozostanie żadna znana strata. CLI oraz Console
odróżniają liczby zweryfikowane/odtworzone od nierozwiązanej historii; nieczytelny
dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia sprzed potwierdzeń dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają oryginalnego trwałego dowodu dostarczenia. Zwykłe polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny audyt zachowanej historii pozwala ustalić, co istnieje obecnie, bez przepisywania pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj następującą kolejność:

1. Zachowaj spójne migawki SQLite na węzłach źródłowych, zanim retencja kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki i kopie zapasowe PostgreSQL; wyklucz bazy walidacyjne oraz syntetyczne rekordy testów dymnych.
2. Zweryfikuj nakładające się tożsamości źródeł względem ich pełnej zawartości. Połącz powtarzające się migawki według pierwotnej sekwencji bufora lub identyfikatora UUID logu. Zapisz skróty plików źródłowych, dokładne przedziały czasowe, liczby wierszy oraz wszelkie brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem bazy docelowej. Metryka musi być zgodna z pierwotną nazwą, wartością, znacznikiem czasu i znormalizowanymi etykietami. Próbkowany ponownie wskaźnik (gauge) nie jest oryginalnym pomiarem. Starsze logi SQLite zachowywały milisekundy zamiast przesyłanej sekwencji mikrosekundowej: porównuj je z zachowaną precyzją, uwzględniając wszystkie pola strukturalne oraz liczbę identycznych rekordów.
4. Przywracaj wyłącznie brakujące kwalifikujące się rekordy. Funkcja `reconcileHistoryPage` korzysta z adaptera transakcyjnego PostgreSQL z pakietu Titan; dane rekordów, dowody stron i liczniki postępu są zatwierdzane łącznie z trwałymi ustawieniami PostgreSQL. W zweryfikowanym workerze konserwacyjnym jawnie określ uwierzytelniony transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron. Demon nigdy nie instaluje ani nie uruchamia go niejawnie.
5. Po odzyskaniu powtórz porównanie zawartości w trybie tylko do odczytu. Zachowaj migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy lub ograniczenia precyzji.

Surowe pliki mogą dostarczać dodatkowe zdarzenia nieobecne w migawkach bazy danych. Zachowaj oryginalne pliki na ich hoście, w tym stały zakres bajtów dla plików aktywnych. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu oraz jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną zawartość strukturalną, jak i czas oraz komunikat istniejącego zdarzenia: niezgodność metadanych stanowi jawny przypadek nierozwiązany, a nie przyzwolenie na dodanie duplikatu czy nadpisanie starego wiersza. Zarchiwizuj wiersze bez daty oraz niekompletne rekordy wielowierszowe; liczba fizycznych wierszy nie jest liczbą utraconych zdarzeń.

Kolizję czasu i komunikatu można rozwiązać wyłącznie przy użyciu dodatkowych dowodów tożsamości. Przykładowo dwa sąsiednie rekordy cyklu życia mogą wskazywać różne wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne wiersze, ich skróty oraz wszystkie zapisane pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama różnica wartości metadanych nie rozstrzyga, czy zdarzenia brakuje, czy też to samo zdarzenie zostało przekształcone.

Zapisz zweryfikowane odzyskiwanie jako nowy obiekt `HistoryManifest` z polem `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`), `evidenceDigest` oraz zwięzłym `explanation`. Odwołanie musi odpowiadać już zweryfikowanemu źródłu w tym samym węźle i kategorii, ze znaną dodatnią liczbą braków równą oczekiwanej liczbie rekordów nowego źródła. Oryginalny manifest i dowody stron pozostają niezmienione. Nieznane liczby, zmienione odciski palców, konkurencyjne procesy odzyskiwania oraz wygasłe rekordy nie mogą zamknąć luki. Dopiero końcowa transakcja zawierająca każdy oczekiwany wiersz i prawidłowy łańcuch skrótów udostępnia osobny dowód odzyskania. Są to zweryfikowane operacje konserwacyjne, a nie nowe RPC akceptujące dowolne flagi rozstrzygania.

Tabela `sync_history_sources` przechowuje niezmienne manifesty i postęp; tabela `sync_history_pages` przechowuje uporządkowane skróty stron i wyniki zatwierdzeń. Ich osobna historia migracji z sumami kontrolnymi korzysta z mechanizmu uruchamiania Omnitron/Titan/Kysera. Strony tworzą łańcuch skrótów, którego końcowy skrót oraz łączna liczba wierszy muszą zgadzać się z manifestem źródła. Utracona odpowiedź może ponownie odtworzyć tę samą stronę; zmienione dane, przerwany łańcuch lub sprzeczna tożsamość powodują błąd transakcji. Częściowy import pozostaje jawnie częściowy. Zwykłe przyjmowanie danych, bieżące wskaźniki, liczniki źródeł oraz własność aplikacji pozostają nienaruszone.

Sprawdź pokrycie poleceniem `omnitron node check <node>` lub rozwiń sekcję **Historia sprzed potwierdzeń · pokrycie i luki** w diagnostyce węzła w Console. Oba widoki odczytują ten sam obiekt DTO `history`: przedziały czasowe źródła, liczbę wierszy sprawdzonych/oczekiwanych, liczbę rekordów obecnych/odzyskanych, czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka wyświetla swoje wyjaśnienie, czas weryfikacji oraz osobny identyfikator źródła w polu `resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta kolejka nie może zmienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk odrzuca punkty wykraczające poza horyzont historii metryk. Brakujące logi spoza wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych archiwach źródłowych; nie są ponownie wstawiane tylko po to, aby znów zostać usunięte. Dowody zatwierdzenia opisują audyt w określonym momencie, a nie trwałe przechowywanie każdego rekordu danych. Kopie zapasowe bazy danych mogą niezależnie poświadczać istniejące identyfikatory UUID logów oraz ich pełną zawartość bez tworzenia drugiej kopii w aktywnej tabeli.

### Powtarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający plik `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator blokuje jakąkolwiek zmianę tego pliku blokady przed opublikowaniem katalogu kandydującego. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, ale wersje ich zależności przechodnich nie są zamrożone. Dołączaj i weryfikuj plik blokady podczas przygotowywania powtarzalnego wdrożenia we flocie.

Instalacja i aktywacja są rozdzielone. Instalacja weryfikuje skrót archiwum, instaluje pakiet w nowym katalogu równoległym, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej kompletne potwierdzenie instalacji. Proces ten nie naprawia działającego wydania w miejscu. Zależności natywne muszą być budowane i testowane pod kątem docelowego systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node; zamrożone środowisko z systemu macOS nie jest pakietem dla systemu Linux.

Demon, który nadal jest właścicielem procesów aplikacji, wymaga kontrolowanego restartu w celu pełnej aktualizacji węzła. Najpierw zarejestruj dokładny wykaz uruchomionych i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, czy też zapewnić odwracalny kontrakt powiązania z frameworkiem. Przed pracami konserwacyjnymi zweryfikuj na odizolowanych kopiach zarówno kandydujące powiązanie, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zachowaj wydania aplikacji, poświadczenia oraz dane; nigdy nie przywracaj starej bazy replikacji na wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje rozruchowe aplikacji działających wcześniej online, używając odizolowanego czytnika wersji kandydującej, obsługującego pliku wykonywalnego Node, argumentów preload, katalogu roboczego oraz prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie powiązana; CLI oraz Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w wykazie ani w potwierdzeniach odzyskiwania. Identyczne ścieżki rozruchowe są sprawdzane raz, aplikacje offline nie są importowane, a klasyczne aplikacje pozostają objęte swoimi kontraktami powiązań i kondycji. Odczyt ma łączny limit czasu wynoszący dwie minuty. Waliduje to mechanizm ładujący względem bieżących powiązań aplikacji; nie zastępuje jednak testowania kandydujących powiązań na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej pełny fizyczny graf zależności npm, a także skróty pakietów i dodatki natywne. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node ma wbudowany moduł o tej samej nazwie; manifest zastępujący go modułem wbudowanym może przejść kontrolę skrótu, a jednocześnie zawieść przy imporcie takim jak `process/`. Przechowuj weryfikator i migawkę zależności każdej rejestracji razem z jej artefaktami oraz odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję, uwierzytelnianie RPC oraz postęp replikacji każdej wcześniej działającej aplikacji. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po osobno przygotowanym przejściu na stałego właściciela; zwykła aktualizacja pakietu nie zmienia po cichu własności procesów ani konta systemowego.

### Stopniowe aktualizacje i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł główny i węzły robocze niezależnie. Nowe węzły główne dołączają wersjonowane potwierdzenie z polami `committedIds` i `discardedIds`; starsze węzły ignorują dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia odbioru, rejestrując je jako niezweryfikowane. Worker, który wyłącznie wypycha dane do niestandardowego odbiornika, musi obsługiwać uwierzytelnione pobieranie przed aktualizacją swojego kontrolera. Przed przejściem do kolejnego etapu wdrożenia sprawdź aktualny stan sieci mesh oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo dopisywane wpisy używają w warstwie sieciowej trwałej losowej epoki bufora oraz numeru sekwencyjnego. Dzięki temu nowa lokalna baza danych nie może kolidować z identyfikatorami poprzedniej bazy w księdze węzła głównego. Potwierdzenie z innej epoki zostaje odrzucone. Przywrócenie migawki bazy danych nie jest równoznaczne z utworzeniem nowej bazy danych: przywróć cały jej stan łącznie i skoordynuj ponowne odtwarzanie z węzłem głównym. Nie kopiuj tabel ani nie resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron, opartego na Titan i Kysera. Zmiany schematu oraz historia migracji są zatwierdzane łącznie. Migracja ma charakter addytywny i nie posiada destrukcyjnego automatycznego wycofywania. Starsze węzły główne mogą potwierdzać paczki z nowych węzłów, ale ich potwierdzenia pozostają niezweryfikowane. Gdy węzeł zacznie emitować identyfikatory kwalifikowane epoką, obniżenie wersji jego pliku binarnego wymaga jawnego planu zgodności: starszy producent powróciłby do identyfikatorów numerycznych i mógłby ponownie wysłać oczekujący wpis pod innym kluczem księgi. Kontrole zgodności backendu obejmują zarówno rejestry migracji węzła głównego, jak i węzła lokalnego. Migracja węzła głównego `014_replication_receipts` oznacza historyczne wyniki jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie można wiarygodnie wywnioskować. Księga deduplikacji ma okno retencji; nie jest nieograniczonym archiwum gwarancji dokładnie jednokrotnego dostarczenia (exactly-once).

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host z systemem Linux może otrzymać zakwalifikowanego operatora
oraz plan hosta, podczas gdy jego bieżące usługi nadal działają. Traktuj
dostarczenie i aktywację jako osobne zatwierdzenia. Użyj konta administratora
i zachowaj oryginalne identyfikatory skrzynek odbiorczych (inbox ID), skróty
manifestów oraz recenzje dla każdego hosta.

| Etap | Polecenie | Dowody do zachowania |
| --- | --- | --- |
| Identyfikacja hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Odczytuje rekord kontrolera bez kontaktowania się z węzłem. |
| Dopuszczenie archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalny przegląd katalogu oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiązanie odbiornika | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej i manifest dla wybranego odbiorcy. |
| Instalacja odbiornika | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` zwraca skrót. `install` i `inspect` wymagają tego skrótu oraz oryginalnego manifestu. Instalacja nie zmienia wyboru środowiska uruchomieniowego. |
| Import operatora lub planu | `omnitron fleet rollout delivery-import <binding>` | Osobna lokalna skrzynka odbiorcza i manifest dla każdego dostarczenia. |
| Dostarczenie danych wejściowych | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z `review`. Użyj go dla `operator` lub `plan`, a także do późniejszego `inbox-status` lub `inspect`. |
| Przegląd przełączenia | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu**, jej manifestu, recenzji odbiorcy oraz natywnej rewizji wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczby aplikacji i kontenerów. |

Powyżej podano nazwy poleceń. Użyj opcji `--help` przypiętego CLI, aby sprawdzić
wymagane dane wejściowe. Tylko operacja `apply` przejścia może zażądać
przejrzanego przełączenia. Zarówno `apply`, jak i `recover` wymagają
oryginalnego skrótu przygotowania w `--review`, oprócz skrótu odbiorcy
w `--recipient-review`.

**W przypadku utraty odpowiedzi** zachowaj tę samą skrzynkę odbiorczą. Przy
instalacji odbiornika użyj `receiver inspect`. Przy pasywnym dostarczaniu
porównaj `delivery inbox-status` z `delivery inspect`. Przy przejściu sprawdź
potwierdzenia oryginalnej instancji i operatora przed rozważeniem odzyskiwania.
Wysłanie kolejnego żądania apply może przerwać przełączenie, które już trwa.

### Przejęcie kontroli przez hosta {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` sprawdza zapisany punkt
końcowy, konto oraz fizyczną instancję przed odebraniem plików.
`omnitron service system-transition` nadzoruje przejrzane przejście pary
jednostek systemd. Uzgadnianie po stronie hosta może zbadać przerwaną
operację. Rozruch w przód po zewnętrznej wymianie wymaga osobnego skrótu
`review-forward`. `omnitron service system-transition-worker` to ukryty proces
roboczy uruchamiany przez mechanizm przejścia. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hosta 0.4.41](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md),
aby poznać dane wejściowe kwalifikacji, warunki dopuszczenia i procedury odzyskiwania.

## Wzorce wieloregionowe {#multi-region-patterns}

Używaj odrębnego identyfikatora klastra i bazy autorytetu dla każdego
niezależnego regionu. Pojedyncza płaszczyzna sterowania obejmująca wiele
regionów wymaga, aby każdy uczestnik mógł połączyć się z tą samą zapisywalną
instancją główną w ramach budżetu czasowego dzierżawy. Niezależnie
administrowane węzły mogą korzystać z inwentarza floty i replikacji bez
dołączania do klastra.

## Utrata łączności i przełączenie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczną władzę, gdy odnowienie nie powiedzie się
lub minie lokalny termin. Proces roboczy, który nie może odczytać autorytatywnej
instancji głównej, odmawia wykonania nowego efektu zatrzymania. Odczytywalna
instancja zapasowa nie może autoryzować zatrzymania. Po odzyskaniu bazy danych
porównaj przywróconą historię dzierżaw z epokami zaakceptowanymi przez
odbiorców. Starsza epoka lub sprzeczna inkarnacja w tej samej epoce wymaga
uzgodnienia. Zachowaj dotychczasowych właścicieli aplikacji i sprawdź
potwierdzenia węzłów przed ponowieniem częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdzenie stanu klastra | `omnitron cluster status` |
| Oddanie bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Rejestracja węzła | `omnitron node add --name N --host H ...` |
| Sprawdzenie wszystkich węzłów | `omnitron node check` |
| Opróżnienie węzła | `omnitron --json`, następnie `OmnitronFleet.drainNode` (brak skrótu w CLI) |
| Łączność dla konkretnego węzła | `omnitron node check <id>` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszego efektu.**
  Wymagaj bieżącej epoki w transakcji bazodanowej lub u zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.**
  Wszyscy kandydaci muszą korzystać z jednej zapisywalnej instancji autorytetu,
  której odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania peerów z dzierżawami PostgreSQL.** Przeprowadź
  wszystkich włączonych uczestników przez przejrzany plan przed dopuszczeniem
  skoordynowanych zadań.
- **Usuwanie wygasłych wierszy dzierżaw.** Resetuje to epoki izolacji (fencing);
  zwalniaj własność bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokadę.** Skonfiguruj skończone limity
  czasowe pozyskiwania z puli; operacje dzierżawy już ograniczają zapytania SQL
  i czas oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o małym opóźnieniu.** To replikacja
  wsadowa o nominalnym taktowaniu pobierania z instancji master co 15 s. Do
  koordynacji między demonami w czasie rzeczywistym używaj bezpośredniego RPC
  do odpowiedniej usługi.
- **Edytowanie pliku `data/daemon-state.db` instancji slave z oczekiwaniem, że zmiany się
  rozpropagują.** Instancje slave podlegają konfiguracji mastera. Zmiany zostaną
  nadpisane przy następnej synchronizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce
  klastra w systemie
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
