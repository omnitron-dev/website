---
sidebar_position: 9
id: "pl/omnitron/cluster"
slug: "/pl/docs/omnitron/cluster"
title: "Klaster i flota"
description: "Omnitron wielowęzłowy — wybór lidera, replikacja stanu, operacje na flocie."
locale: "pl"
canonicalId: "omnitron/cluster"
canonicalSha256: "fbf8aeac9871a062"
---

# Klaster i flota {#cluster-fleet}

Gdy uruchamiasz Omnitron na więcej niż jednym węźle, ich pracę koordynują dwa
podsystemy: **klaster** (wybór lidera, spójność płaszczyzny sterowania) oraz
**flota** (inwentarz węzłów, zapytania międzywęzłowe).

Na tej stronie omówiono oba podsystemy. Operatorzy pojedynczych węzłów mogą
pominąć tę sekcję — żaden z tych mechanizmów nie działa bez
`cluster.enabled: true` ani bez zarejestrowanych węzłów floty.

Zweryfikowano na podstawie `apps/omnitron/src/cluster/` oraz
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Aby uzyskać wizualne wprowadzenie do właściciela, strażnika (guardian), topologii
węzłów oraz terminologii Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Dwie role, dwie warstwy {#two-roles-two-layers}

| Warstwa | Koncepcja | Identyfikator usługi |
| ----- | ------- | ---------- |
| Klaster | Lider / obserwator w małym zestawie demonów | `OmnitronCluster` |
| Flota | Inwentarz węzłów, międzywęzłowe operacje floty | `OmnitronFleet`, `OmnitronNodes` |
| Synchronizacja stanu | Replikacja wsadowa między demonami | `OmnitronSync` |

Demon w trybie `role: master` pełni funkcję płaszczyzny sterowania. Demon w
trybie `role: slave` działa autonomicznie i synchronizuje stan z powrotem do
węzła nadrzędnego przez `OmnitronSync`. Opcjonalna koordynacja klastra obserwuje
bieżącego posiadacza dzierżawy bazodanowej przez `OmnitronCluster`; nie
przekazuje ona automatycznie własności aplikacji.

## Kiedy czego używać {#when-to-use-what}

| Konfiguracja | Zastosowanie |
| ----- | --- |
| Pojedyncza maszyna, brak potrzeby HA | Żadne — domyślnie `role: master`, bez klastra |
| Wiele maszyn, brak koncepcji lidera (każdy demon niezależny) | Flota — rejestruj węzły, wykonuj zapytania między nimi |
| Wiele kontrolerów wymagających wspólnej obserwacji autorytetu | Opcjonalna koordynacja dzierżawą PostgreSQL; efekty zewnętrzne nadal wymagają odgradzania (fencing) po stronie odbiorcy |
| Środowisko wieloregionowe z autonomicznymi węzłami brzegowymi synchronizującymi się z centralnym węzłem master | Flota + wzorzec ról master-slave (klaster nie jest potrzebny) |

## Koordynacja z autorytetem PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` korzysta teraz z opcjonalnego dostawcy
`@omnitron-dev/titan-database/coordination`. Wiersz w tabeli
`titan_database_leases` rejestruje tożsamość kontrolera, świeżą inkarnację dla
każdego cyklu życia procesu, trwałą dziesiętną epokę oraz czas wygaśnięcia
mierzony przez PostgreSQL. Migracja `016_cluster_lease` tworzy tę tabelę za
pośrednictwem fasady migracji Omnitron. Dostawca nie tworzy tabel podczas uruchamiania.

Zastępuje to wcześniejszą implementację wyboru opartego na peerach. `requestVote`
oraz `leaderHeartbeat` nie są już metodami RPC. Zdalny wywołujący nie może ogłosić
się liderem, zmienić kadencji ani wstrzymać wyborów. Wszystkie pozostałe metody RPC
klastra wymagają uwierzytelnionego autorytetu.

Pozyskanie i odnowienie dzierżawy zatwierdzane są synchronicznie. Kandydaci
szeregują się na tym samym wierszu bazy danych; zwolnienie dzierżawy zachowuje
epokę zamiast ją usuwać. Nowy właściciel otrzymuje wyższą epokę. Wygasłe
przyznanie nie może zostać odnowione, a stary właściciel nie może zwolnić
dzierżawy swojego następcy. Łańcuchy dziesiętne zachowują epoki przekraczające
zakres bezpiecznych liczb całkowitych w JavaScript.

PostgreSQL zapewnia [wstawianie z obsługą konfliktów](https://www.postgresql.org/docs/current/sql-insert.html),
[blokowanie wierszy](https://www.postgresql.org/docs/current/explicit-locking.html) oraz
[zegar bazy danych](https://www.postgresql.org/docs/current/functions-datetime.html).
Wszyscy kandydaci muszą korzystać z tej samej zapisywalnej bazy danych. Jej
polityka odzyskiwania i przełączania awaryjnego musi zachowywać zatwierdzone epoki.
Jest to koordynacja oparta na bazie danych, a nie niezależne kworum Raft ani
replikowany dziennik poleceń Omnitron.

### Autorytet i odgradzanie efektów {#authority-and-effect-fencing}

Węzeł roboczy dopuszcza zatrzymanie zarządzanego stosu dopiero po zweryfikowaniu
podpisu Ed25519 kontrolera i odczytaniu bieżącej dzierżawy na zapisywalnej
instancji głównej PostgreSQL. Podpisany plan wiąże zarejestrowany klaster i węzeł,
źródłowy projekt i stos, rewizję właściciela, generacje aplikacji, niezmienne
identyfikatory kontenerów oraz czas wygaśnięcia. Węzeł roboczy zapisuje najwyższą
zaakceptowaną epokę w swoim trwałym stanie. Ponownie sprawdza autorytet pomiędzy
zamknięciem aplikacji, wycofaniem infrastruktury a usunięciem kontenera. Utrata
dzierżawy może pozostawić zatrzymanie w stanie częściowym. Przed kontynuacją
sprawdź wynik dla każdego węzła i uzyskaj świeży plan od bieżącego lidera. Prace
dopuszczone przed przekazaniem przywództwa mogą zostać ukończone. Nieosiągalny
węzeł pozostaje niepotwierdzony.

Użyj `PostgresLeaseStore.withLease` dla efektów wewnątrz tej samej transakcji
PostgreSQL. Protokół odbiorcy obsługuje `stack.stop` oraz
`stack.resume-installed`. Odzyskiwanie wiąże ostatnie zatrzymanie węzła,
generacje aplikacji, zachowane wydanie, konfigurację uruchomienia oraz rozmieszczenie
z nową podpisaną operacją. Każdy węzeł sprawdza aktywną dzierżawę przed otwarciem
swojego właściciela oraz przed zleceniem każdego uruchomienia. Uruchomienie już
dopuszczone może zostać ukończone mimo przekazania przywództwa. Kolejne
uruchomienia wymagają bieżącego autorytetu. Plan odzyskiwania ma pięciominutowe
okno dopuszczenia. Nowe wdrożenia oraz udostępnianie infrastruktury wymagają
osobnych adapterów odbiorcy. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).
Stanowe przełączanie awaryjne wymaga dodatkowo ogrodzenia wymuszanego przez usługę
danych. Zobacz [bramki wydania](./release-readiness.md).

Kontroler ogranicza lokalną świeżość od momentu **przed** wysłaniem żądania do
bazy danych, używając czasu monotonicznego oraz strażnika wygaśnięcia według
zegara ściennego na wypadek uśpienia hosta. Opóźniona odpowiedź nie może
rozpocząć nowego pełnego czasu życia. Awaria bazy danych, utracone odnowienie lub
wygasłe potwierdzenie czynią kontroler obserwatorem. Oczekujące żądania nie mogą
go ożywić po zamknięciu procesu ani po ustąpieniu na żądanie operatora.

### Rejestracja kontrolera lub węzła roboczego {#enroll-a-controller-or-worker}

Zastosuj migrację Omnitron `016_cluster_lease` we wspólnej bazie danych autorytetu.
Skonfiguruj środowisko usługi demona za pomocą `OMNITRON_CLUSTER_DATABASE_URL`.
Przyznaj kontrolerom uprawnienia `SELECT`, `INSERT` oraz `UPDATE` dla tabeli
`titan_database_leases`. Węzły robocze wymagają wyłącznie uprawnienia `SELECT`.
Połączenia zdalne wymagają `sslmode=verify-full`. Stosuj politykę przełączania
awaryjnego bazy danych, która zachowuje potwierdzone zapisy dzierżawy.

Ustaw następujące pola w prywatnym pliku `$OMNITRON_HOME/config.json` danej
instancji. Używaj tego samego identyfikatora klastra we wszystkich uczestnikach
oraz unikalnego, stabilnego identyfikatora odbiorcy dla każdej instalacji. Przypnij
pasujący `nodeId` każdego celu w jego topologii stosu. Adres węzła może zmieniać
się niezależnie od tożsamości, która zaakceptowała przydział.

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
interwały sygnałów kontrolnych (heartbeat). Kontrolery potrzebują również lokalnej
tożsamości floty na potrzeby wyborów. Trwała rejestracja węzła roboczego odrzuca
brakującą konfigurację lub inną tożsamość przy ponownym uruchomieniu. Zwykłe
floty z jednym kontrolerem mogą korzystać z domyślnego trybu wyłączonego.

## Usługa RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Metoda | Uprawnienia | Efekt |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Koordynacja, przyczyna autorytetu, epoka, obserwowany lider oraz świeżość dzierżawy |
| `stepDown()` | administrator | Lokalna degradacja, zwolnienie tej epoki i odczekanie jednego interwału dzierżawy przed ponownym konkurowaniem |
| `isLeader()` | viewer/operator/admin lub usługa płaszczyzny sterowania | Czy ten kontroler posiada obecnie potwierdzone, świeże przyznanie |

```bash
omnitron cluster status
omnitron cluster step-down
```

Status zawiera pola `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` oraz
operacje odbiorcy obsługiwane przez ten backend w `fencedOperations`. W automatyzacji
używaj `omnitron --json cluster status`. Pole `participant` rozróżnia kontroler,
zarejestrowany węzeł roboczy oraz samodzielnego demona. Węzły robocze raportują
swoją zarejestrowaną tożsamość. Starszy węzeł bez usługi diagnostyki zwraca
nieznane uczestnictwo oraz niezerowy kod wyjścia CLI. Kontrola wstępna odzyskiwania
sprawdza oddzielnie uprawnienia właściciela procesu oraz zachowane dowody.
`term` jest dziesiętnym łańcuchem epoki lub `null`, gdy nie zaobserwowano żadnego
autorytetu. Wygasła obserwacja nie zawiera `leaderId`. Poprzednie pole `votedFor`
zostało usunięte. CLI raportuje ten sam autorytet i przyczyny, które są zwracane
do diagnostyki węzłów w Console.

Jeśli nie można potwierdzić zwolnienia dzierżawy, wycofanie z roli lidera (step-down)
zgłasza błąd; lokalny kontroler pozostaje zdegradowany, a dzierżawa w bazie danych
wygasa normalnie. Nigdy nie twierdzi ona, że inny kontroler przejął już rolę lidera.
Zamknięcie procesu unieważnia również oczekujące wyniki pozyskania lub odnowienia
przed zwolnieniem autorytetu.

### Granica aktualizacji {#upgrade-boundary}

Przygotuj addytywne rozszerzenie schematu i zachowaj zweryfikowany artefakt
wycofania (rollback) przed podmianą backendu. Istniejące procesy master/slave nie
wymagają włączonej koordynacji klastra. Nie mieszaj starszych kontrolerów wyboru
peerowego i kontrolerów dzierżawy we włączonej płaszczyźnie sterowania: wyłącz
starszy mechanizm wyboru u wszystkich jego uczestników przed dopuszczeniem nowego
trybu koordynacji. Sama ta zmiana nie przenosi działających obciążeń ani nie
dowodzi bezpieczeństwa stanowego przełączania awaryjnego.

## Synchronizacja konfiguracji — `ConfigSyncService` {#config-sync--configsyncservice}

Demon tworzy narzędzie do śledzenia skrótów konfiguracji, gdy uruchamianie klastra
na kontrolerze zakończy się powodzeniem. Narzędzie to udostępnia funkcje
porównawcze i synchronizacyjne. Automatyczna dystrybucja plików ekosystemu między
kontrolerami nie jest wpięta w uruchamianie demona. Udostępniaj zweryfikowane
deklaracje niezależnie na każdym kontrolerze.

## Usługa RPC `OmnitronFleet` — inwentarz węzłów {#omnitronfleet-rpc-service--node-inventory}

Odrębna od klastrów. Flota to dowolny zestaw zarejestrowanych węzłów; nie wymagają
one wyboru lidera.

| Metoda | Uprawnienia | Efekt |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Wszystkie zarejestrowane węzły floty |
| `getNode({nodeId})` | viewer | Jeden węzeł według identyfikatora |
| `getSummary()` | viewer | Zbiorczy stan zdrowia, liczby |
| `registerNode(registration)` | operator | Dodanie węzła do floty |
| `removeNode({nodeId})` | operator | Usunięcie |
| `setRole({nodeId, role})` | operator | Awans / degradacja |
| `drainNode({nodeId})` | operator | Opróżnienie tego węzła z obciążeń |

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

Harmonogram węzła master aktualizuje własny zarejestrowany wiersz w skonfigurowanym
interwale kontroli stanu. Zdalny stan zdrowia i łączność pochodzą z kontroli
zarejestrowanych węzłów oraz uwierzytelnionych obserwacji sieci mesh. Wywołujący
nie może zaktualizować żywotności dowolnego węzła poprzez podanie jego identyfikatora.

Próg wykrywania niedostępności we flocie jest sterowany przez
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (domyślnie `90_000 ms`).

## `OmnitronNodes` — rozszerzone zarządzanie węzłami {#omnitronnodes--extended-node-management}

Usługa floty przechowuje rejestr na żywo; `OmnitronNodes` przechowuje
**zarejestrowany inwentarz** (zadeklarowane węzły, poświadczenia SSH, historię
stanu zdrowia). Zakresy te częściowo się pokrywają, ale służą innym celom.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` zwraca historyczny stan
zdrowia pogrupowany w przedziały czasowe. Aplikacja webowa używa tego do
wyświetlania zielonych/żółtych/czerwonych pasków dostępności.

| Parametr | Wartość domyślna (metoda RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min na przedział) |

Każdy przedział raportuje dostępność ping / omnitron jako wartość procentową
z zakresu `0.0–1.0`. (Wątek monitora zdrowia demona utrzymuje dłuższe okno
retencji — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — ale dotyczą one
przechowywania wyników kontroli, a nie domyślnego przedziałowania tej metody.)

## Synchronizacja stanu — usługa `OmnitronSync` {#state-sync--omnitronsync-service}

Mechanizm replikacji master-slave. Węzły podrzędne (slave) lokalnie zbierają
metryki, logi, ślady i zdarzenia alertów. Węzeł główny (master) co 15 sekund pobiera partie danych przez
uwierzytelnione połączenie Netron, przetwarza je (ingest), a następnie potwierdza
identyfikatory przyjęte, zduplikowane lub jawnie odrzucone. Nieudane wpisy pozostają w kolejce oczekujących.

| Metoda | Efekt |
| ------ | ------ |
| `drainBuffer({limit?})` | Po stronie węzła podrzędnego: pobranie oczekujących danych bez czekania na cykliczną synchronizację |
| `ackDrained({ids, receipt?})` | Atomowe zwolnienie identyfikatorów i zapisanie wyniku: zatwierdzone, odrzucone lub niezweryfikowane |
| `getSyncStatus()` | Zmierzone bajty/wiek kolejki, historia trwałych potwierdzeń, ciągły postęp oraz odnotowane straty |

W przypadku zachowanej historii użyj metod `readUnverifiedMetrics` oraz `acknowledgeReconciliation`
za pośrednictwem [uzgadniania po stronie kontrolera](#reconcile-historical-metric-receipts).
Metody przeznaczone wyłącznie do komunikacji maszynowej, `issueAlertDrill` i `inspectAlertDrill`, realizują
część roboczą [ćwiczenia dostarczania alertów](./observability.md#alert-drill).

### Poświadczenia połączenia {#connection-credentials}

W przypadku zarejestrowanych węzłów kontroler zawsze otwiera tunel Xec SSH do demona i przekazuje swój token typu bearer wyłącznie do numerycznego gniazda nasłuchującego na pętli zwrotnej (loopback). Sam osiągalny publiczny port TCP pozwala jedynie na sondowanie żywotności (liveness probe). Wbudowany dialer sieci mesh wystawia dla każdego węzła pięciominutowe poświadczenie `service_role`. Odnawia je na tym samym peerze Netron na 30 sekund przed wygaśnięciem, łącząc równoległe wywołania oraz odczyty sygnału heartbeat. Tunel SSH i trwające operacje pozostają nienaruszone. Węzeł przy każdym wywołaniu niezależnie sprawdza podpisaną tożsamość oraz czas jej wygaśnięcia.

Odnowienie poświadczenia ma dziesięciosekundowy limit czasu. Niepowodzenie wstrzymuje wysłanie oczekującej operacji i nawiązuje nowe połączenie ze świeżym poświadczeniem; nie ponawia ono mutacji aplikacji. Odrzucony podpis czyści zapisany w pamięci podręcznej sekret podpisujący węzła, natomiast przekroczenie czasu warstwy transportowej nie oznacza, że sekret jest błędny. Status sieci mesh udostępnia pola `credentialExpiresAt`, `credentialRefreshedAt` oraz `lastCredentialError`, bez samego materiału poświadczeń. CLI i Console odróżniają wygasłą tożsamość od prawidłowego, uwierzytelnionego połączenia.

Przed wprowadzeniem wygasania tokenów dla poszczególnych wywołań zaktualizuj węzeł główny przed węzłami podrzędnymi: starsze węzły główne nie potrafią odnowić tożsamości przyjętego peera. Niestandardowy dialer może dostarczać `refreshCredential` oraz `expiresAt`; poświadczenia nieodnawialne wymagają nawiązania nowego połączenia po wygaśnięciu. Zwykłe nieuwierzytelnione połączenie może badać żywotność, ale nie może prowadzić replikacji.

Uwierzytelnianie sieci mesh wymaga od zdalnego demona potwierdzenia podmiotu `service_role` o skończonym czasie ważności. Ping dowodzi osiągalności. Odczyt wersji wydania na potrzeby dopuszczenia (admission), odpytywanie skrzynki wychodzącej (outbox) i wydawanie poleceń wymagają uwierzytelnionego peera. Wiele zarejestrowanych identyfikatorów węzłów wskazujących ten sam adres demona sprawia, że adres ten jest niedostępny do sterowania, dopóki rejestracja nie stanie się jednoznaczna.

Wdrożenia stosów używają identycznego adresu demona, portu i opcjonalnego identyfikatora węzła z rejestru jak sieć mesh. Błąd rejestru lub magazynu zaufania zatrzymuje wdrożenie przed wysłaniem poleceń przez SSH.

Na potrzeby wstępnej konfiguracji SSH (bootstrap) przed zatwierdzeniem odcisku hosta porównaj zaobserwowany odcisk z niezależnie zaufaną kopią. Automatyzacja używa przypięcia (pin) zapisanego w rejestrze dla dokładnego hosta, portu SSH i użytkownika. Bez przypięcia Xec wymaga istniejącego, pasującego wpisu w pliku `known_hosts` konta kontrolera. Nowa maszyna wymaga jawnej decyzji o zaufaniu, zanim otrzyma poświadczenia. [Sprawdź i zatwierdź klucz hosta.](./terminal.md#verify-the-host-before-connecting)

### Konfiguracja synchronizacji — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Zaprojektowana z myślą o **spójności ostatecznej** (eventually consistent):
- Węzły podrzędne buforują włączone kategorie danych w lokalnym SQLite WAL z ustawieniem `synchronous=FULL`. Skonfigurowany limit bajtów może usuwać najstarsze niedostarczone wpisy; takie straty są odnotowywane.
- Pobieranie przez węzeł główny jest wznawiane po ponownym uwierzytelnionym połączeniu; nieudane wpisy pozostają w buforze.
- Ponawianie połączenia stosuje wykładniczy backoff; procesy aplikacji działają dalej niezależnie.
- Idempotentne partie — bezpieczne do ponawiania.
- Rozwiązywanie konfliktów: dla konfiguracji wygrywa znacznik czasu węzła głównego; dane
  węzła podrzędnego działają wyłącznie w trybie dopisywania (append-only).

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

Jeśli węzeł główny jest offline, aplikacje na węzłach podrzędnych działają dalej niezależnie. Replikacja
przechowuje dane aż do skonfigurowanego limitu bufora. Gdy węzeł główny powróci, oczekujące
dane są opróżniane podczas kolejnych cykli; status zachowuje również dowód ewentualnych strat.

### Rozdzielne odczytywanie połączenia, zaległości i dostarczania {#reading-connection-backlog-and-delivery-separately}

Polecenie `omnitron node check <id>` oraz szczegóły węzła w Console stosują tę samą interpretację.
Połączony kanał RPC dowodzi osiągalności, a nie replikacji. Zanim węzeł główny zaraportuje postęp,
wymagany jest świeży status. Pusta kolejka oznacza stan opróżniony; niedawne
potwierdzenie przy młodej kolejce oznacza nadążanie na bieżąco. Stare oczekujące dane oznaczają nadrabianie zaległości,
a kolejka bez niedawnego potwierdzenia oznacza opóźnienie. Czasy trwania mierzy się
na węźle źródłowym, dzięki czemu rozbieżność zegarów hostów nie generuje pozornych opóźnień.

Nowe węzły raportują dokładny rozmiar ładunków UTF-8 w bajtach. `bufferSize` obejmuje oczekujące ładunki;
`retainedBufferSize` uwzględnia ponadto zwolnione wpisy czekające na wygaśnięcie retencji. Żadna z tych wartości
nie stanowi rozmiaru plików SQLite, jego indeksów ani WAL w systemie plików. Singleton utrzymywany przez
wyzwalacze transakcyjne wraz z wyszukiwaniami indeksowymi dostarcza status bez skanowania
całej kolejki przy każdym odpytaniu. Starsze schematy korzystają z mierzonego mechanizmu zapasowego (fallback).

Opcjonalny obiekt `evidence` przetrwa podmianę demona oraz zwykłą retencję:

| Pole | Znaczenie |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Zakres zapisanej historii; dla wcześniejszych danych nie przyjmuje się żadnych gwarancji |
| `producedThrough` | Najwyższy lokalny numer sekwencyjny wygenerowany w tym buforze |
| `releasedThrough` | Ciągła sekwencja, która nie jest już oczekująca; może obejmować odrzucenia lub eksmisje |
| `committedThrough` | Ciągłe, trwałe potwierdzenia ładunków od `firstTrackedId`; zatrzymuje się na wpisie oczekującym, niezweryfikowanym lub utraconym |
| `committedRows` | Rekordy potwierdzone przez początkowy zapis w bazie danych lub późniejsze uzgodnienie powiązane z ładunkiem |
| `discardedRows` | Trwale odrzucone rekordy usunięte z kolejki po zapisaniu faktu odrzucenia |
| `unverifiedRows` | Rekordy zwolnione z kolejki bez trwałego dowodu przyjęcia ładunku |
| `evictedRows` | Niedostarczone rekordy usunięte z powodu lokalnych limitów bufora |
| `lastCommittedAt`, `lastLossAt` | Utrwalone znaczniki czasu dla potwierdzonych zapisów oraz znanych strat |
| `reconciliation` | Późniejsze `verifiedRows`, `restoredRows`, `lastReconciledAt` oraz zakres dowodu (`master` lub `source`) |

Zerowa wartość `unverifiedRows` obejmuje tę zapisaną epokę od `firstTrackedId`.
Starsze buforowane wiersze mogą mieć `syncOutcome = NULL`, ponieważ ich odbiorca pochodzi sprzed wprowadzenia
rozliczania potwierdzeń. Taki brak nie przesądza ani o trwałości zapisu, ani o utracie;
znajdują się one poza tą granicą uzgadniania i nie są po cichu certyfikowane.

Te pola sekwencji są łańcuchami znaków, co zachowuje precyzję liczb całkowitych. Granica
przed pierwszym śledzonym wpisem oznacza, że nie udowodniono jeszcze żadnego ciągłego potwierdzenia.
Liczniki odnoszą się do wskazanej epoki śledzenia. Straty pozostają widoczne nawet wtedy, gdy
kolejka stanie się pusta; restart lub przebieg retencji nie może ich wymazać.

Węzeł główny utrwala wynik każdego potwierdzenia w tej samej transakcji co same dane.
Utracona odpowiedź i powtórzona partia zachowują ten wynik: wcześniejsze odrzucenie nigdy nie
staje się zatwierdzonym duplikatem. Jeśli zapisanie odrzucenia się nie powiedzie, źródło utrzymuje
ten wpis jako oczekujący. Począwszy od migracji `015_persistent_metrics`, metryki są
zapisywane przez adapter PostgreSQL frameworku Titan w tej samej transakcji. Udane
potwierdzenia dowodzą więc zatwierdzenia zarówno ładunku, jak i jego wpisu w księdze (ledger).
Oryginalny znacznik czasu pomiaru i uwierzytelniony węzeł źródłowy zostają zachowane.

Na zaktualizowanych demonach podrzędnych adapter SQLite frameworku Titan zapisuje historię wykresów oraz
skrzynkę wychodzącą replikacji w jednej transakcji. Nieudany zapis do skrzynki wychodzącej wycofuje obie operacje;
ponowienia z tymi samymi identyfikatorami próbek nie kolejkują duplikatów. Zastępuje to
znacznik (watermark) odpytywania, który mógł pomijać opóźnione próbki. Retencja wykresów nigdy nie usuwa
niedostarczonych wpisów skrzynki wychodzącej.

Historyczne `unverifiedRows` nie są automatycznie promowane przez aktualizację. Starszy
odbiorca działający w pamięci mógł przyjąć wartości bez utrwalenia ich oryginalnych
próbek. Starsze węzły mogą natychmiast otrzymywać nowe trwałe potwierdzenia, ale wymagają
własnej aktualizacji backendu, aby zyskać atomową lokalną skrzynkę wychodzącą. Limity bufora oraz liczniki znanych strat
nadal obowiązują; zobacz [diagnostykę trwałości metryk](./observability.md#metric-persistence-and-confirmation).

### Uzgadnianie historycznych potwierdzeń metryk {#reconcile-historical-metric-receipts}

Użyj polecenia `omnitron --json node reconcile <node>`, aby sprawdzić zachowane, zwolnione z kolejki wpisy
metryk. Dodaj `--restore`, gdy celem jest naprawa zidentyfikowanej historii.
Strony są ograniczone liczbą wpisów i bajtów, utrwalają epokę/granicę źródła i zwracają
kursor oparty na kluczu (keyset cursor). Zwykłe zbieranie danych i replikacja działają dalej niezależnie.

Próbka pasuje wyłącznie wtedy, gdy zgadzają się jej nazwa metryki, aplikacja, węzeł źródłowy, etykiety,
oryginalny znacznik czasu oraz wartość. Próbkowane ponownie (resampled) wykresy nie są dokładnymi próbkami źródłowymi.
Ponowne użycie tożsamości z inną treścią powoduje niepowodzenie transakcji. Brakująca historia
jest odtwarzana przy użyciu tej samej stabilnej tożsamości próbki oraz adaptera Titan PostgreSQL co przy
zwykłym przyjmowaniu danych. Odtworzenie starego punktu nie nadpisuje najnowszej wartości wskaźnika typu gauge.

Dziennik `sync_reconciliations` węzła głównego rejestruje nowy dowód `present` lub `restored`,
skrót ładunku, tożsamość próbki, epokę źródła, oryginalny wynik w księdze,
identyfikator potwierdzenia oraz czas weryfikacji. Odtworzone próbki, dowody i liczniki podsumowujące
są zatwierdzane razem. Oryginalne oświadczenie `sync_ingested` jest zachowane: dzisiejsza naprawa
nie dowodzi, że starszy odbiorca zatwierdził dane podczas ich pierwotnego dostarczenia.

Po stronie źródła dowód musi pasować do wciąż zachowanego, niezmiennego ładunku i epoki.
Jego dziennik, zmniejszenie `unverifiedRows` oraz zwiększenie `committedRows`
są zatwierdzane w jednej transakcji SQLite WAL/FULL. Potwierdzenie rezerwuje
zapisującego SQLite przed odczytaniem migawki źródła, dzięki czemu równoległe bieżące przyjmowanie danych
nie może unieważnić odroczonej eskalacji z odczytu do zapisu. Oryginalne pola `syncOutcome` i `syncedAt`
pozostają niezmienione. Powtórzone strony i utracone odpowiedzi nie mogą policzyć ani odtworzyć wpisu
dwukrotnie. Po błędzie ponów ten sam kursor; nie jest potrzebny reset kolejki ani przywracanie bazy danych.
Inne kategorie, przycięte ładunki, odrzucone wpisy, kolidująca zawartość
oraz inna epoka nie mogą być certyfikowane tą ścieżką odzyskiwania metryk.

Opcjonalny dziennik ma własną historię `sync_reconciliation_migrations` zabezpieczoną sumami kontrolnymi,
korzystającą z publicznego mechanizmu migracji Omnitron poprzez Titan/Kysera. Dodaje ona
dwie tabele i pozostawia główny rejestr bez zmian. Zweryfikowany worker zbudowany z tego
samego kodu może uzgadniać starszy węzeł równolegle z jego działającym demonem, bez
zmiany własności aplikacji ani jednostek usług. Przypnij i zweryfikuj workera, użyj
istniejących zależności natywnych węzła i najpierw przetestuj ponowne otwarcie jego bazy danych w
starszym środowisku uruchomieniowym. Zwykłe CLI korzysta z RPC i nigdy nie instaluje workera niejawnie.

Przywracanie respektuje ustawienie `monitoring.metrics.historyMaxAge`; wcześniej zatwierdzone dane, których brakuje
po retencji, nie są po cichu wskrzeszane. Dowód rejestruje przeszły zapis, a nie
bezterminowe przechowywanie ładunku ani dostępność replik czy kopii zapasowych. Dzienniki dowodów zachowują
skróty i tożsamości niezależnie od retencji wykresów i kolejki, bez pełnych
ładunków. Dopóki pozostaje jakakolwiek nierozwiązana luka historyczna lub odnotowana strata,
ciągła granica jest konserwatywna i może pozostać na swoim poprzednim progu. Przesuwa się
poza tę niepewność dopiero wtedy, gdy wszystkie luki zostaną rozstrzygnięte i nie pozostanie żadna znana strata.
CLI i Console odróżniają liczby zweryfikowane/odtworzone od nierozwiązanej
historii; nieczytelny dziennik dowodów pozostaje jawnym błędem diagnostycznym.

### Historia sprzed potwierdzeń dostarczenia {#history-before-delivery-receipts}

Dane sprzed `firstTrackedId` nie mają oryginalnego trwałego dowodu dostarczenia. Standardowe polecenie `node reconcile` celowo pozostaje w obrębie śledzonej granicy. Osobny audyt zachowanej historii pozwala ustalić, co istnieje obecnie, bez przepisywania pierwotnych deklaracji ani cofania tej granicy.

Podczas odzyskiwania starszej historii stosuj następującą kolejność:

1. Zabezpiecz spójne migawki SQLite na ich węzłach źródłowych, zanim retencja kolejki usunie kolejne dowody. Zinwentaryzuj starsze migawki oraz kopie zapasowe PostgreSQL; wyklucz bazy walidacyjne i syntetyczne rekordy testów dymnych.
2. Zweryfikuj pokrywające się tożsamości źródeł względem ich pełnej zawartości. Połącz powtarzające się migawki według pierwotnej sekwencji bufora lub UUID logu. Zapisz hasze plików źródłowych, dokładne przedziały czasowe, liczby wierszy oraz wszelkie brakujące zakresy sekwencji.
3. Sprawdź ograniczone strony względem miejsca docelowego. Metryka musi odpowiadać swojej oryginalnej nazwie, wartości, znacznikowi czasu oraz znormalizowanym etykietom. Próbkowany ponownie wskaźnik (gauge) nie jest oryginalnym pomiarem. Stare logi SQLite zachowywały milisekundy zamiast przesłanej sekwencji mikrosekundowej: porównuj w zachowanej precyzji, uwzględniając wszystkie pola ustrukturyzowane oraz liczbę identycznych rekordów.
4. Przywracaj wyłącznie brakujące, kwalifikujące się rekordy. `reconcileHistoryPage` korzysta z adaptera transakcji PostgreSQL w Titan; ładunki, dowody stron oraz liczniki postępu są zatwierdzane razem z trwałymi ustawieniami PostgreSQL. Utrzymuj uwierzytelniony transport, natywne środowisko uruchomieniowe oraz budżety pamięci i stron jako jawne w zweryfikowanym workerze konserwacyjnym. Demon nigdy nie instaluje ani nie uruchamia takiego workera niejawnie.
5. Powtórz porównanie zawartości w trybie tylko do odczytu po zakończeniu odzyskiwania. Zachowaj migawki oraz raport z audytu, w tym wszelkie nierozwiązane zakresy lub ograniczenia precyzji.

Surowe pliki mogą dostarczyć dodatkowych zdarzeń nieobecnych w migawkach baz danych. Zachowaj oryginalne pliki na ich macierzystym hoście, w tym stały zakres bajtów dla plików aktywnych. Importuj wyłącznie rekordy z wiarygodnym bezwzględnym znacznikiem czasu oraz jednoznaczną tożsamością zdarzenia. Przed wstawieniem sprawdź zarówno pełną ustrukturyzowaną zawartość, jak i czas oraz treść komunikatu istniejącego zdarzenia: niezgodność metadanych jest jawnym nierozwiązanym przypadkiem, a nie pozwoleniem na dodanie duplikatu czy nadpisanie starego wiersza. Zarchiwizuj linie bez daty oraz niekompletne rekordy wieloliniowe; liczba fizycznych linii nie jest liczbą utraconych zdarzeń.

Kolizję czasu i komunikatu można rozwiązać wyłącznie za pomocą dodatkowych dowodów tożsamości. Na przykład dwa sąsiednie rekordy cyklu życia mogą wskazywać różne wartości `workerId` w tej samej milisekundzie. Porównaj oryginalne linie, ich hasze oraz wszystkie zapisane pola, zanim potraktujesz je jako dwa osobne zdarzenia. Sama różna wartość metadanych nie przesądza o tym, czy zdarzenie brakuje, czy też to samo zdarzenie zostało przekształcone.

Zapisz zweryfikowane odzyskiwanie jako nowy `HistoryManifest` z polem `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (z `historyGapDigest`), `evidenceDigest` oraz zwięzłym `explanation`. Odwołanie musi wskazywać już zweryfikowane źródło na tym samym węźle i w tej samej kategorii, ze znaną dodatnią liczbą luk równą oczekiwanej liczbie rekordów nowego źródła. Pierwotny manifest oraz dowody stron pozostają bez zmian. Nieznane liczby rekordów, zmienione odciski palców, konkurencyjne odzyskiwania oraz wygasłe rekordy nie mogą zamknąć luki. Dopiero końcowa transakcja ze wszystkimi oczekiwanymi wierszami i poprawnym łańcuchem haszy ujawnia osobny dowód odzyskiwania. Są to przeglądane operacje konserwacyjne, a nie nowe RPC przyjmujące dowolne flagi rozwiązywania.

`sync_history_sources` przechowuje niezmienne manifesty oraz postęp; `sync_history_pages` przechowuje uporządkowane hasze stron i wyniki zatwierdzania. Ich osobna historia migracji zabezpieczona sumami kontrolnymi korzysta z mechanizmu uruchamiania Omnitron/Titan/Kysera. Strony tworzą łańcuch haszy, którego końcowy skrót oraz łączna liczba wierszy muszą zgadzać się z manifestem źródła. Utracona odpowiedź może ponownie odtworzyć tę samą stronę; zmienione dane, przerwany łańcuch lub sprzeczna tożsamość powodują niepowodzenie transakcji. Częściowy import pozostaje jawnie częściowy. Zwykłe pozyskiwanie danych, bieżące wskaźniki, liczniki źródeł oraz własność aplikacji pozostają nienaruszone.

Sprawdź pokrycie poleceniem `omnitron node check <node>` lub rozwiń sekcję **History before receipts · coverage and gaps** w diagnostyce węzła w Console. Oba miejsca odczytują ten sam obiekt DTO `history`: przedziały czasowe źródła, wiersze sprawdzone i oczekiwane, liczby wierszy obecnych i przywróconych, czas weryfikacji, zachowaną precyzję znaczników czasu oraz jawne luki. Odzyskana luka wyświetla swoje wyjaśnienie, czas weryfikacji oraz osobny identyfikator źródła w polu `resolved`; nierozwiązane luki pozostają widoczne. Zweryfikowany zakres źródła nie poświadcza wcześniejszej historii. Nieznana liczba brakujących wierszy pozostaje nieznana; pusta kolejka nie może zmienić jej w zero.

Podczas naprawy przestrzegaj skonfigurowanej polityki retencji. Odzyskiwanie metryk odrzuca punkty wykraczające poza horyzont historii. Brakujące logi spoza wybranego horyzontu logów są zliczane jako `expiredRows` i pozostają w zachowanych archiwach źródeł; nie są ponownie wstawiane tylko po to, by znów zostać usunięte. Dowody zatwierdzenia opisują audyt w konkretnym momencie, a nie trwałe przechowywanie każdego ładunku. Kopie zapasowe baz danych mogą niezależnie potwierdzać istniejące UUID logów i ich pełną zawartość bez tworzenia drugiej kopii w tabeli produkcyjnej.

### Powtarzalne natywne pakiety węzłów {#reproducible-native-node-bundles}

Przygotowuj aktualizacje natywnego demona obok działającej wersji. Pakiet zawierający `package-lock.json` jest instalowany za pomocą `npm ci --omit=dev`; instalator blokuje jakąkolwiek zmianę tego pliku blokady przed opublikowaniem katalogu kandydującego. Starsze pakiety bez pliku blokady zachowują swoją ścieżkę instalacji, jednak wersje ich zależności przechodnich nie są zamrożone. Dołączaj i waliduj plik blokady podczas przygotowywania powtarzalnego wdrożenia we flocie.

Instalacja i aktywacja to osobne etapy. Instalacja weryfikuje hasz archiwum, instaluje je w nowym katalogu sąsiednim, uruchamia jego CLI i zapisuje wynikowe drzewo zależności. Ponowne użycie tej wersji weryfikuje jej pełne potwierdzenie instalacji. Nie naprawia ona działającego wydania w miejscu. Zależności natywne muszą być budowane i testowane pod kątem systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node obiektu docelowego; zamrożone środowisko uruchomieniowe z macOS nie jest pakietem dla systemu Linux.

Demon, który nadal zarządza procesami aplikacji, wymaga kontrolowanego restartu w celu pełnej aktualizacji węzła. Najpierw utrwal dokładny stan działających i zatrzymanych aplikacji, politykę uruchamiania projektu, bieżącą wersję frameworka, jednostkę usługi, stan prywatny oraz kolejkę replikacji. Każda aplikacja musi zadeklarować, czy jej zależności są niezależne, albo dostarczyć odwracalny kontrakt powiązania z frameworkiem. Przed pracami konserwacyjnymi zweryfikuj na odizolowanych kopiach zarówno powiązanie kandydata, jak i przywrócenie poprzedniego powiązania. Podczas wycofywania zmian zachowuj wydania aplikacji, poświadczenia oraz dane; nigdy nie przywracaj starej bazy replikacji na wpisy zebrane po wykonaniu kopii zapasowej.

Przed aktywacją Omnitron odczytuje z dysku deklaracje startowe aplikacji wcześniej działających online za pomocą odizolowanego readera kandydata, docelowego pliku wykonywalnego Node, argumentów preload, katalogu roboczego oraz prywatnego środowiska. Nieudany odczyt blokuje przejście, zanim jakikolwiek proces zostanie zatrzymany lub jakakolwiek zależność zostanie ponownie powiązana; CLI i Console otrzymują ten sam błąd aktualizacji. Środowisko pozostaje na węźle i nie jest zapisywane w inwentarzu ani w potwierdzeniach odzyskiwania. Identyczne ścieżki startowe są sprawdzane raz, aplikacje offline nie są importowane, a aplikacje klasyczne pozostają objęte swoimi kontraktami powiązań i kondycji. Odczyt ma łączny limit czasu wynoszący dwie minuty. Waliduje to mechanizm ładowania względem bieżących powiązań aplikacji; nie zastępuje testowania powiązań kandydata na odizolowanych kopiach.

Odczyt deklaracji nie importuje każdego modułu workera. Przed przełączeniem odizolowanego lub przypiętego środowiska uruchomieniowego aplikacji zweryfikuj jej pełny fizyczny graf zależności npm, a także hasze pakietów i natywne dodatki. Zależność zadeklarowana jako `process`, `buffer` lub `events` jest pakietem npm, mimo że Node ma wbudowany moduł o tej samej nazwie; manifest podstawiający moduł wbudowany może przejść weryfikację hasza, a mimo to zawieść przy imporcie takim jak `process/`. Przechowuj weryfikator każdej rejestracji oraz migawkę zależności razem z jej artefaktami i odrzucaj niekompletne migawki przed zatrzymaniem aplikacji.

Aktualizuj po jednym węźle naraz. Przed przejściem do kolejnego węzła zweryfikuj kondycję każdej wcześniej działającej aplikacji, uwierzytelnianie RPC oraz postęp replikacji. Sam działający demon nie spełnia tego warunku. [Procedura przekazania backendu](./backend-handoff.md) staje się dostępna dopiero po osobno przygotowanym przejęciu przez stałego właściciela; zwykła aktualizacja pakietu nie zmienia po cichu własności procesu ani konta systemowego.

### Aktualizacje kroczące i wymiana bazy danych {#rolling-upgrades-and-database-replacement}

Aktualizuj węzeł główny i węzły robocze niezależnie. Nowe węzły główne dołączają wersjonowane potwierdzenie z polami `committedIds` oraz `discardedIds`; stare węzły ignorują dodatkowe pole. Nowe węzły nadal akceptują stare potwierdzenia odbioru, zapisując je jako niezweryfikowane. Worker, który wyłącznie wysyła dane do niestandardowego odbiornika, musi obsługiwać uwierzytelniony pull przed aktualizacją swojego kontrolera. Przed przejściem dalej w ramach wdrożenia sprawdź aktualny status sieci mesh oraz nowe potwierdzenie.

Istniejące oczekujące identyfikatory pozostają niezmienione podczas migracji SQLite. Nowo dopisywane wpisy używają w transmisji trwałej losowej epoki bufora oraz sekwencji. Nowa lokalna baza danych nie może zatem kolidować z identyfikatorami poprzedniej bazy w rejestrze węzła głównego. Potwierdzenie z innej epoki jest odrzucane. Przywrócenie migawki bazy danych nie jest równoznaczne z utworzeniem nowej bazy danych: przywróć cały jej stan łącznie i skoordynuj ponowne odtwarzanie z węzłem głównym. Nie kopiuj tabel ani nie resetuj sekwencji ręcznie.

Dowody SQLite korzystają z publicznego mechanizmu uruchamiania migracji Omnitron, wspieranego przez Titan i Kysera. Zmiany schematu oraz historia migracji są zatwierdzane razem. Migracja ma charakter przyrostowy i nie posiada destrukcyjnego automatycznego wycofywania. Starsze węzły główne mogą potwierdzać paczki z nowych węzłów, jednak ich potwierdzenia pozostają niezweryfikowane. Gdy węzeł zacznie emitować identyfikatory kwalifikowane epoką, obniżenie wersji jego pliku binarnego wymaga jawnego planu kompatybilności: starszy producent wróciłby do identyfikatorów numerycznych i mógłby ponownie wysłać oczekujący wpis pod innym kluczem rejestru. Kontrole kompatybilności backendu obejmują zarówno rejestry migracji węzła głównego, jak i węzła lokalnego. Migracja węzła głównego `014_replication_receipts` oznacza historyczne wyniki jako niezweryfikowane, ponieważ wcześniejszych odrzuceń nie można wiarygodnie wywnioskować. Rejestr deduplikacji ma okno retencji; nie jest nieograniczonym archiwum exactly-once.

## Dostarczanie aktualizacji systemu Linux {#linux-system-delivery}

Zarejestrowany host z systemem Linux może otrzymać zakwalifikowanego operatora oraz plan hosta,
podczas gdy jego bieżące usługi nadal działają. Traktuj dostarczenie i aktywację jako
oddzielne zatwierdzenia. Korzystaj z konta administratora i zachowaj oryginalne
identyfikatory skrzynek odbiorczych (inbox ID), skróty manifestów oraz recenzje dla każdego hosta.

| Etap | Polecenie | Materiały do zachowania |
| --- | --- | --- |
| Zidentyfikuj hosta | `omnitron fleet rollout delivery-recipient <node>` | Przypięta rejestracja administracyjna. Polecenie odczytuje rekord kontrolera bez kontaktowania się z węzłem. |
| Dopuść archiwum odbiornika | `omnitron fleet rollout import-receiver-catalog <directory>` | Lokalna weryfikacja katalogowa oryginalnego archiwum oraz niezależny dowód kwalifikacji. |
| Powiąż odbiornik | `omnitron fleet rollout import-receiver <binding>` | Lokalny identyfikator skrzynki odbiorczej oraz manifest dla wybranego odbiorcy. |
| Zainstaluj odbiornik | `omnitron fleet rollout receiver <operation> <inboxId>` | Operacja `review` zwraca skrót (digest). Operacje `install` oraz `inspect` wymagają tego skrótu i oryginalnego manifestu. Instalacja nie zmienia bieżącego wyboru środowiska uruchomieniowego. |
| Zaimportuj operatora lub plan | `omnitron fleet rollout delivery-import <binding>` | Oddzielna lokalna skrzynka odbiorcza oraz manifest dla każdego dostarczenia. |
| Dostarcz dane wejściowe | `omnitron fleet rollout delivery <operation> <inboxId>` | Zachowaj skrót odbiorcy z operacji `review`. Użyj go dla `operator` lub `plan`, a także później dla `inbox-status` lub `inspect`. |
| Zweryfikuj przełączenie | `omnitron fleet rollout system-transition prepare <inboxId>` | Użyj skrzynki odbiorczej **planu** (`plan`), jej manifestu, recenzji odbiorcy oraz rewizji natywnego wyboru. Przed zatwierdzeniem sprawdź zwrócone stosy oraz liczbę aplikacji i kontenerów. |

Powyżej podano nazwy poleceń. Sprawdź wymagane parametry wejściowe za pomocą `--help` przypiętego CLI.
Jedynie operacja `apply` przejścia może zlecić zweryfikowane przełączenie. Zarówno `apply`,
jak i `recover` wymagają oryginalnego skrótu przygotowania we fladze `--review`, oprócz
skrótu odbiorcy we fladze `--recipient-review`.

**Jeśli odpowiedź zaginie**, zachowaj tę samą skrzynkę odbiorczą. W przypadku instalacji odbiornika użyj
`receiver inspect`. Przy dostarczeniu pasywnym porównaj `delivery inbox-status`
z `delivery inspect`. W przypadku przejścia sprawdź potwierdzenia oryginalnej instancji oraz
operatora przed rozważeniem odzyskiwania. Wysłanie kolejnego żądania `apply`
może przerwać przełączenie, które już trwa.

### Przejęcie operacji przez hosta {#linux-host-operations}

Po stronie odbiorcy `omnitron service system-delivery` przed odebraniem plików sprawdza
zarejestrowany punkt końcowy, konto oraz instancję fizyczną.
`omnitron service system-transition` nadzoruje zweryfikowane przejście pary jednostek systemd.
Uzgodnienie po stronie hosta (reconciliation) pozwala zbadać przerwaną operację.
Rozruch w przód po zewnętrznej podmianie wymaga osobnego skrótu `review-forward`.
`omnitron service system-transition-worker` to ukryty worker
uruchamiany przez mechanizm przejścia. Nie wywołuj go ręcznie.

Zobacz [przewodnik aktualizacji hosta 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md),
aby poznać wymagane dane kwalifikacyjne, warunki dopuszczenia oraz procedury odzyskiwania.

## Wzorce wieloregionowe {#multi-region-patterns}

Używaj odrębnego identyfikatora klastra oraz bazy autorytetu dla każdego niezależnego regionu.
Pojedyncza płaszczyzna sterowania obejmująca wiele regionów wymaga, aby każdy uczestnik był w stanie połączyć się z tym samym
zapisywalnym serwerem głównym (primary) w ramach swojego budżetu czasu dzierżawy. Niezależnie administrowane węzły mogą
korzystać z inwentarza floty i replikacji bez rejestrowania się w klastrze.

## Utrata łączności i przełączenie awaryjne bazy danych {#connectivity-loss-and-database-failover}

Odizolowany kontroler traci użyteczny autorytet, gdy odnowienie nie powiedzie się lub
upłynie lokalny termin ważności. Worker, który nie może odczytać autorytatywnego serwera głównego (primary),
odrzuca nowy efekt zatrzymania (stop). Replika w trybie tylko do odczytu (standby) nie może autoryzować zatrzymania.
Po odtworzeniu bazy danych porównaj przywróconą historię dzierżaw z epokami
zaakceptowanymi przez odbiorców. Starsza epoka lub konfliktujące wcielenie (incarnation) w tej samej
epoce wymaga uzgodnienia (reconciliation). Zachowaj dotychczasowych właścicieli aplikacji i sprawdź
potwierdzenia węzłów przed ponowną próbą wykonania częściowej operacji.

## Operacje {#operations}

| Cel | Polecenie |
| ---- | ------- |
| Sprawdź stan klastra | `omnitron cluster status` |
| Zrezygnuj z bieżącego przywództwa (administrator) | `omnitron cluster step-down` |
| Zarejestruj węzeł | `omnitron node add --name N --host H ...` |
| Sprawdź wszystkie węzły | `omnitron node check` |
| Opróżnij węzeł (drain) | `omnitron --json`, następnie `OmnitronFleet.drainNode` (brak jeszcze skrótu w CLI) |
| Łączność poszczególnych węzłów | `omnitron node check <id>` |
| Stan floty | `omnitron fleet status` |
| Kondycja floty | `omnitron fleet health` |
| Metryki floty | `omnitron fleet metrics` |

## Antywzorce {#anti-patterns}

- **Traktowanie zaobserwowanego lidera jako autoryzacji dla późniejszego efektu.** Wymagaj
  bieżącej epoki w transakcji bazodanowej lub u zdalnego odbiorcy.
- **Niezależne bazy danych dla kontrolerów w jednej przestrzeni nazw koordynacji.** Wszyscy
  kandydaci muszą korzystać z jednego zapisywalnego autorytetu, którego odzyskiwanie zachowuje epoki.
- **Mieszanie starszego głosowania peer z dzierżawami PostgreSQL.** Przeprowadź wszystkich włączonych
  uczestników przez zweryfikowany plan przed dopuszczeniem skoordynowanych zadań.
- **Usuwanie wygasłych wierszy dzierżaw.** Resetuje to epoki odgradzania (fencing); należy zwalniać własność
  bez usuwania jej historii.
- **Nieograniczone oczekiwanie na pulę lub blokady.** Skonfiguruj skończone limity czasu pozyskania z puli;
  operacje dzierżawy już ograniczają czas zapytań SQL oraz oczekiwania na blokady.
- **Traktowanie `OmnitronSync` jako RPC o niskim opóźnieniu.** Jest to replikacja
  wsadowa o nominalnym cyklu pobierania przez węzeł nadrzędny (master) co 15 s. Do koordynacji w czasie rzeczywistym
  między demonami używaj bezpośredniego RPC do odpowiedniej usługi.
- **Edytowanie pliku `state.json` węzła podrzędnego (slave) i oczekiwanie na propagację zmian.**
  Węzły podrzędne zależą od konfiguracji węzła nadrzędnego. Edycje zostają nadpisane przy
  kolejnej synchronizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md#cluster-subsystem) — miejsce
  klastra w systemie
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Dokumentacja usług](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Demon](./daemon.md#daemon-configuration) — pola konfiguracji klastra
