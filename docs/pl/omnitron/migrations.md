---
id: "pl/omnitron/migrations"
slug: "/pl/docs/omnitron/migrations"
title: "Migracje bazy danych"
description: "Definiuj, sprawdzaj i wykonuj migracje bazy danych za pomocą współdzielonego API oraz CLI Omnitron."
locale: "pl"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Migracje bazy danych {#database-migrations}

Użyj `@omnitron-dev/omnitron/migration` do definiowania, wykonywania oraz
inspekcji migracji. Polecenie `omnitron migrate` korzysta z tego samego API. Aplikacje nie potrzebują
osobnej zależności Kysera ani drugiego narzędzia CLI do migracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zainstaluj Omnitron oraz sterownik używany przez aplikację. Ten przykład dla PostgreSQL
pobiera pulę połączeń przez wąski adapter; nie inicjalizuje kontenera DI Titan ani nie uruchamia
demona.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

Flaga `--config path/to/config.ts` wybiera inną konfigurację. Domyślnym poleceniem
jest `status`; inspekcja nigdy nie aplikuje migracji. Flaga `--daemon` jawnie wybiera
rejestr oraz bazę danych demona. Nie można jej łączyć z `--config`.
Opcja `--to NAME` aplikuje włączny prefiks migracji; `--steps N` jest prawidłowe tylko dla `down`.
Nieprawidłowe lub sprzeczne argumenty kończą się błędem jeszcze przed otwarciem bazy danych.

Polecenie `verify` zwraca kod wyjścia 2 w przypadku zmienionych definicji, brakujących plików **lub nieznanych
sum kontrolnych**. Operacja zakończona powodzeniem zwraca kod 0; pozostałe błędy zwracają niezerowy
kod wyjścia wraz z przyczyną oraz wskazówkami dotyczącymi naprawy. Wyjście JSON stosuje
standardowy kontrakt Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Bezpośrednie operacje zapisu migracji przez CLI wymagają autonomicznych uprawnień cyklu życia. Na zarejestrowanym kontrolerze użyj [planu schematu backendu](./cli.md#backend-replacement) do wprowadzania zmian w schemacie demona. W autonomicznym ekosystemie udostępniającym skrypty migracyjne pakietów polecenie `omnitron infra migrate --dry-run` wypisuje rozwiązane pakiety w kolejności zależności.

## Gwarancje i ograniczenia {#guarantees-and-limits}

| Mechanizm | Zachowanie |
| --- | --- |
| Wykonywanie | Kysera dostarcza jednolity silnik, obejmujący również CLI oraz API zgodności z Titan |
| Blokowanie w PostgreSQL | Jedno przypięte połączenie utrzymuje blokadę doradczą (advisory lock) i wykonuje migracje; pula jednopołączeniowa działa poprawnie |
| Domyślna atomowość | Treść każdej migracji, wpis historii oraz suma kontrolna zatwierdzają się razem |
| Atomowość wsadowa | Tryb `transactionMode: 'batch'` zatwierdza całą operację jednocześnie; wymaga transakcji i zatrzymania przy błędach |
| Inspekcja | Polecenia `status`, `inspect` oraz uruchomienia próbne (dry run) nie tworzą tabel ani nie przejmują historii |
| Integralność | Definicje SQL mają skróty zawartości; dowolne funkcje zwrotne (callbacks) muszą dostarczyć stabilną wartość `checksum` |
| Wycofywanie (rollback) | Brakujące definicje lub brakujące procedury `down` odrzucają cały plan przed jakimkolwiek wycofaniem |
| Ponawianie | Brak ślepego ponawiania po niejednoznacznym błędzie połączenia; najpierw sprawdź trwałą historię |
| Czyszczenie zasobów | Polecenia zamykają własne połączenia i zachowują zarówno błędy operacji, jak i błędy czyszczenia |

New daemon PostgreSQL and local SQLite migration executions record checksums through
that same engine. Wait — let's translate that! Good thing I caught myself pasting! Let's replace with the full Polish translation carefully.

Nowe wykonania migracji PostgreSQL demona oraz lokalnych baz SQLite zapisują sumy kontrolne przez
ten sam silnik. Starsze proceduralne definicje demona zawierają zadeklarowane skróty źródłowe
SHA-256, sprawdzane względem ich niezmiennych plików źródłowych w CI; transpilacja
oraz ścieżki instalacji nie zmieniają tych skrótów. Nowe definicje SQL używają
`defineSqlMigration`, aby wyliczyć skrót bezpośrednio z kodu SQL.

Świeża baza danych musi przejść `omnitron --json migrate up --daemon`, a następnie
`omnitron --json migrate verify --daemon`. Starsze wiersze dziennika bez sum kontrolnych
pozostają oznaczone jako `unverified`: ani inspekcja, ani kolejne `up` nie wymyślają historycznej
integralności ani nie zastępują zapisanych czasów wykonania. Dodanie deklaracji sumy kontrolnej nie przepisuje istniejących treści migracji ani historii. Aktualizacja demona
zawierającego te deklaracje wymaga strażnika (guardian) obsługującego
[weryfikowane przejście metadanych](./backend-handoff.md#checksum-metadata-on-existing-migrations).
Kandydujące CLI zgłasza starszego strażnika przed zmianą stanu cyklu życia;
jest to oddzielne od zastosowania migracji schematu lub przejęcia historycznych skrótów.

PostgreSQL oraz SQLite obsługują transakcyjne zmiany schematu. Operacje DDL w MySQL mogą zatwierdzać się
niejawnie, dlatego tryb wsadowy (batch) odrzuca MySQL. SQLite nie posiada międzyprocesowej blokady
doradczej: równoległe procesy zapisujące mogą zakończyć się błędem zajętości (busy). Szereguj wdrożenia
i jawnie obsługuj ten błąd. Proces będący właścicielem puli sterownika musi obserwować
jej asynchroniczne zdarzenia błędów, jak również odrzucone obietnice zapytań.

Tryb wsadowy przyjmuje główny uchwyt bazy danych, a nie transakcję będącą własnością wywołującego. Haki
zakończenia wtyczek uruchamiają się po zatwierdzeniu wsadu. Błąd `MigrationHookError.applied` oznacza,
że zmiana w bazie danych została zatwierdzona mimo awarii obserwatora: nie uruchamiaj ponownie
treści migracji, aby naprawić obserwator.

## Przejmij istniejącą aplikację {#adopt-an-existing-application}

Zachowaj wdrożony dziennik, nazwy wersji, kodowanie sum kontrolnych oraz tożsamość
blokady. Nie twórz drugiego dziennika ani nie wnioskuj o wykonaniu migracji na podstawie istnienia tabel.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Tekstowe identyfikatory blokad używają funkcji `hashtext` z PostgreSQL, zgodnej z aplikacjami,
które wcześniej korzystały z `pg_advisory_xact_lock(hashtext(...))`. Zachowaj ten identyfikator
bez zmian podczas wdrożenia kroczącego (rolling deployment). Nowe aplikacje używają wbudowanej (inline) sumy kontrolnej
oraz monotonicznej kolumny `execution_order`; istniejące dzienniki muszą jawnie wskazać swój rzeczywisty
układ. Adapter odrzuca żądaną kolumnę sortującą, która nie istnieje.
Wyszukiwanie historii w PostgreSQL podąża za `search_path` połączenia; jawne ustawienie
`schema` przypina dziennik do tego schematu. Skonfigurowana tabela pomocnicza (sidecar) sum kontrolnych jest tworzona
wyłącznie przy zapisach; inspekcja nigdy jej nie tworzy. Niestandardowe metody `MigrationHistory` obsługują istniejące ograniczenia pamięci masowej bez
ponownej implementacji wykonywania, transakcji ani blokowania.

Historyczny wiersz pozbawiony sumy kontrolnej ma status **unverified**, a nie stanowi dowodu niezmienionego źródła.
Po zweryfikowaniu zastosowanych artefaktów użyj jawnych metod mechanizmu wykonawczego (runner)
`adoptChecksums()` lub `baseline(names)`. Obie pobierają blokadę migracji;
żadna nie nadpisuje istniejącego skrótu. Punkt bazowy (baseline) rejestruje wykonanie bez
uruchamiania treści migracji, dlatego wymaga dowodu, że schemat już jest zgodny.

Funkcje `createHardenedRunner` oraz `runMigrationCli` zachowują poprzedni format dziennika Titan,
blokady oraz sum kontrolnych kodu źródłowego funkcji dla istniejących wdrożeń. Ich zachowanie
zaufania przy pierwszym użyciu (trust-on-first-use) oraz dryfu przy wycofywaniu pozostaje polityką zgodności;
nowe aplikacje powinny używać `createMigrationRunner`. Starsze konstruktory błędów
są eksportowane jako `LegacyMigrationLockError` oraz `LegacyMigrationChecksumError`.

## Migracje zarządzane przez stos {#stack-owned-migrations}

Zależność od bazy danych nie uprawnia do zmian schematu. Zadeklaruj jednego właściciela
migracji za pomocą aliasu aplikacji; nazwa bazy danych oraz katalog pakietu mogą się różnić:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Pojedyncze powiązanie może być obiektem zamiast tablicy. Typ `MigrationBinding`
jest eksportowany z `@omnitron-dev/omnitron`. Każdy moduł eksportuje pokazaną powyżej
konfigurację `defineMigrationConfig`. Jego adapter historii, kodowanie sum kontrolnych oraz
blokada pozostają niezależne; tablica określa kolejność wykonywania, a nie połączony dziennik.

Ścieżka `config` jest względna wobec zadeklarowanego `cwd` aplikacji. Zwykła kompilacja pakietu
musi wyemitować `releaseConfig` wewnątrz skompilowanego pakietu wynikowego. Wybrane wydania lokalne
oraz wdrożenia zdalne używają dokładnie tego elementu zweryfikowanego artefaktu. Brakujące,
zmienione lub wychodzące poza dozwolony zakres elementy blokują wykonanie; zaimportowany alias zachowuje pakiet swojego producenta. Nie ma awaryjnego powrotu do kopii źródłowej ani innego migratora.

Ten sam znormalizowany plan steruje lokalnym uruchamianiem, zdalnym wdrażaniem oraz diagnostyką.
Przed udostępnieniem zasobów (provisioning) lokalny stos sprawdza własność, ścieżki oraz rozwiązane
miejsca docelowe połączeń. Przed pierwszym połączeniem migracyjnym każda konfiguracja jest
importowana, a jej definicje są rozwiązywane w odizolowanym procesie potomnym. Fabryki definicji
mogą wyłącznie ładować definicje; za tworzenie połączeń odpowiada `connect()`. Wykonanie używa następnie
`executeMigrationOperation` z własnego SDK aplikacji. Zapytania SQL oraz funkcje zwrotne połączenia
nadal mogą zakończyć się błędem w czasie wykonywania; weryfikacja wstępna (preflight) nie gwarantuje powodzenia migracji.

Konfiguracja otrzymuje pełny, rozwiązany adres `DATABASE_URL`, włącznie z opcjami TLS oraz sesji.
Ścieżka bazy danych musi odpowiadać zadeklarowanej bazie danych. Parametry zapytania (query options) nie mogą
zastępować hosta, portu, bazy danych ani poświadczeń z adresu URL. Sprzeczni właściciele tego samego
rozwiązanego miejsca docelowego odrzucają plan. Rozwiązywanie sekretów z zarządzanego sejfu (vault) pozostaje częścią
istniejącego kontraktu środowiskowego stosu; sekrety nigdy nie są przekazywane jako argumenty poleceń.

Przygotowanie migracji sprawdza `settings.appEnv` względem każdej aplikacji w
stosie przed wyborem właścicieli migracji. Aplikacje niemigrujące mogą mieć własne
nadpisania środowiska; nieznana nazwa aplikacji nadal powoduje odrzucenie planu.
Każdy wybrany migrator otrzymuje wyłącznie własne rozwiązane środowisko aplikacji,
włącznie z zarządzanymi sekretami, zamiast środowiska innych członków stosu.

Wszystkie żądane programy są przygotowywane przed wykonaniem któregokolwiek z nich. Nieudana migracja blokuje
aktywację kandydującej aplikacji, a przerwana migracja nigdy nie jest ponawiana
automatycznie. Wcześniej zatwierdzone rejestry pozostają zatwierdzone: nie istnieje globalna
transakcja obejmująca wiele rejestrów lub baz danych. Przed podjęciem decyzji o wznowieniu użyj kompatybilnych zmian schematu, kopii zapasowych
oraz poleceń `status`/`verify`.

Jawni właściciele migracji na zdalnych stosach muszą znajdować się na jednym jednoznacznym węźle, przetwarzanym
przed konsumentami. Wielu właścicieli rozproszonych na różnych węzłach powoduje odrzucenie planu przed
udostępnieniem zasobów: bieżąca ścieżka wdrożenia nie ma globalnej bariery migracyjnej. Replikowana
aplikacja nie jest po cichu redukowana do dowolnie wybranego właściciela migracji.

### Istniejące skrypty {#existing-scripts}

Ustawienie `migrate: true` zachowuje konwencjonalny program `src/database/migrate.ts` →
`dist/database/migrate.js`, z nazwą bazy danych jako aliasem aplikacji.
W tym zapisie zgodności pominięte lub główne (root) `cwd` zachowuje `apps/<database>`;
inne zadeklarowane `cwd` ma pierwszeństwo. Skrypt otrzymuje `DATABASE_URL` oraz
pola połączenia z prefiksem aplikacji oryginalnego producenta. Ten starszy kontrakt nie potrafi
zachować parametrów zapytania URL i odrzuca je zamiast pomijać ustawienia TLS lub routingu.
Opcja `migrationDir`, która nigdy nie sterowała wykonywaniem, jest odrzucana ze wskazówką naprawy
zalecającą zadeklarowanie jawnego powiązania.

Brak opcji lub wartość `false` oznacza brak migracji. Węzły zdalne nie wnioskują już uprawnień
na podstawie `DATABASE_URL` ani obecności konwencjonalnego skryptu. Starsze powiązania logiczne (boolean)
opisują lokalną bazę danych każdego węzła; dla współdzielonej bazy danych użyj jawnego właściciela.
Alokacje na węzłach niebędących właścicielami nigdy nie tworzą ani nie migrują usług swojego kontrolera.

### Podgląd i diagnostyka {#preview-and-diagnosis}

W przypadku zarejestrowanego stosu migracje działają za pośrednictwem kontraktu przeglądu i wykonywania
`OmnitronProject` w demonie (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Dodanie `--release <id> --ledger <file>` (uporządkowana tablica JSON o rozmiarze do 512 KiB na
program migracyjny) kieruje wykonanie przez `OmnitronProject.reviewReleaseMigrations` oraz
`migrateRelease`, walidując rejestr (ledger) każdego programu względem zachowanych powiązań PostgreSQL,
przeglądając co najwyżej jedną zmianę montowania bramy tylko do odczytu
(`gatewayTransition`, `activationAuthorized: false`), zgłaszając aktywne konflikty zasobów
*przed* zatrzymaniem aplikacji (i sprawdzając je ponownie bezpośrednio przed
wykonaniem) oraz dopuszczając przejrzane obejście nieznanego zrzutu wyłącznie dla kontenera PostgreSQL o potwierdzonym wycofaniu
(`retiredBackup`).

Samo polecenie `omnitron infra migrate --stack <project>/<stack>` bez `--dry-run`,
`--status` lub jednocześnie `--review <sha256>` i `--request-id <uuid>` zostaje odrzucone
przed otwarciem jakiegokolwiek połączenia z bazą danych. Ponowne użycie istniejącego `--request-id` nigdy
nie powtarza migracji; zamiast tego sprawdź jej stan za pomocą `--status <uuid>`. Opcjonalny argument
`[app]` zawęża przegląd lub wykonanie do jednego aliasu aplikacji. Flaga `--status`
kończy się niezerowym kodem wyjścia zawsze, gdy pole `state` w potwierdzeniu nie ma wartości `succeeded`.

Bez `--stack`, w autonomicznym ekosystemie bez zarejestrowanej polityki migracji stosu,
polecenie `omnitron infra migrate [app] [--dry-run]` wyszukuje pakiety przestrzeni roboczej (workspace)
ze skryptem `migrate` i uruchamia `pnpm run migrate` raz na pakiet w kolejności
zależności. Jawna polityka `migrate: false` nigdy nie przechodzi awaryjnie do
skryptów przestrzeni roboczej.

Diagnostyka stosu w Konsoli i CLI pokazuje właścicieli oraz dostępność programów bez wykonywania
plików konfiguracyjnych ani otwierania połączenia z bazą danych. Dostęp do bazy danych, zgodność schematu oraz
zakończenie migracji pozostają odrębnymi dowodami. Procesy robocze (workers) w czasie wykonywania powinny sprawdzać swój
wymagany schemat przez API mechanizmu wykonawczego tylko do odczytu, zamiast aplikować DDL przy uruchamianiu.

## Weryfikacja wydania powrotnego przed pierwszym zapisem {#post-write-recovery}

Załóżmy, że nowe wydanie dodaje kolumnę i zaczyna do niej zapisywać. Poprzednio
działająca aplikacja może już nie rozumieć zapisanych wierszy. Przed zaplanowaniem
próby generalnej należy przejrzeć trzy wydane wersje.

| Rola | Pytanie |
| --- | --- |
| `incumbent` | Które wydanie obecnie obsługuje ruch? |
| `candidate` | Jakie pliki migracji dodaje proponowane wydanie? |
| `recovery` | Które wydanie powrotne może zachować tę historię po rozpoczęciu zapisów? |

Punkt wejścia po stronie serwera `@omnitron-dev/omnitron/recovery-review` odczytuje
lokalne źródła Git, manifesty i archiwa. Ta funkcja pomocnicza zwraca ścieżki migracji
do zbadania w środowisku QA.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Podaj `registeredRoot` jako bezwzględną fizyczną ścieżkę katalogu konfiguracji,
a `apps` jako pełną listę aliasów artefaktów, w tym ładunków statycznych.
Każda rola wymaga własnych pól `release`, `manifestSha256`, `storeRoot` oraz
`sourceRoot`. Użyj bajtów wydanego manifestu oraz czystego checkoutu źródeł
o takim samym prefiksie konfiguracji jak zarejestrowany projekt.

Niezgodność może ujawnić niezarejestrowane pliki, brakujące źródła lub zmienione
sumy kontrolne. Zachowaj pierwotne inwentaryzacje i zbadaj rolę, której dotyczy problem.
`reviewHistoricalMigrationScope` może wyjaśnić historyczną granicę producenta
dla obsługiwanego pakera. Nie daje to uprawnień do wdrożenia.

Ten sam punkt wejścia `@omnitron-dev/omnitron/recovery-review` eksportuje również
funkcje pomocnicze do odzyskiwania handlerów i weryfikacji transkryptów używane podczas
kwalifikacji offline:

- `prepareHandlerRecovery(request)` i `stageHandlerRecoveryInputs(request, staging)`
  walidują oraz przygotowują dane wejściowe zmian handlerów dla wszystkich trzech ról.
- `reviewHandlerRecovery(request, proof)` sprawdza przygotowany plan odzyskiwania
  względem zarejestrowanego dowodu odtworzenia (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` waliduje przypięte parametry profilu esbuild
  (`EsbuildProfile`, `EsbuildPins`) w obrębie artefaktów wydania.
- `verifyRecoveryTranscript(input)` weryfikuje zapisany transkrypt odzyskiwania
  względem oczekiwanych wyników kwalifikacji (`RecoveryQualificationExpected`).

Pomyślny przegląd źródeł nadal pozostawia otwartą kwestię zgodności danych.
Uruchom kwalifikacyjny Pipeline odzyskiwania w izolowanym środowisku QA, przetestuj
nowe zapisy i sprawdź działanie wydania powrotnego na tych wierszach. Zachowaj
identyfikator udanego uruchomienia oraz commit sondy (`probeCommit` akceptuje pełne
40-znakowe SHA-1 lub 64-znakowe SHA-256 identyfikatory Git OID zapisane małymi
literami zarówno w Console, jak i w `reviewedDeploymentRecovery`).
Zobacz [wymagania dotyczące dowodów wydania](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Zweryfikowane addytywne migracje PostgreSQL i właściciel danych {#reviewed-additive-postgres-migrations}

Standardowe kontrole wdrożeń `preserve` oraz `seamless` odrzucają dopisywanie
nowych wpisów do historii migracji. Aby zastosować zweryfikowaną addytywną migrację
PostgreSQL pomiędzy niezmiennym aktywnym wydaniem **A** (urzędującym), przygotowanym
wydaniem kandydującym **B** oraz odrębnym przygotowanym wydaniem powrotnym **C**
(współdzielącym historię migracji i pliki statyczne wydania B, a jednocześnie zdolnym
do obsługi danych zapisanych przez B), użyj polecenia `pnpm exec xec migrate-release`
razem z niezależnie zainstalowanym właścicielem danych PostgreSQL po stronie odbiorcy.

### Wymagania wstępne {#reviewed-additive-prerequisites}

- Osobne loginy bazodanowe dla aplikacji i migracji z zewnętrzną kontrolą nad
  wszystkimi procesami zapisującymi.
- Zweryfikowany punkt przywracania oraz magazyn audytu na kontrolerze.
- Dowody z izolowanych pełnych i przerwanych prób generalnych QA (w tym z odtwarzania),
  wytworzone przez zweryfikowaną definicję Pipeline i sprawdzone przed rejestracją.
- Istniejące wdrożenia zachowują swoją dotychczasową politykę migracji aż do
  wyraźnej rejestracji; CLI nie może zarejestrować właściciela danych na hoście.

### Przepływ pracy operatora {#reviewed-additive-workflow}

1. **Przygotuj wydanie powrotne z tym samym SDK (w razie potrzeby):** użyj
   `pnpm exec xec recovery-handlers --dry-run` (a następnie `--review <digest>`),
   aby przygotować zweryfikowane zamienniki handlerów TypeScript względem commita B
   w prywatnej referencji Git (`refs/omnitron/recovery/handlers-<review>`), wyeksportuj
   je za pomocą `xec recovery-export` i wydaj poleceniem `xec recovery-issue`.
   Zweryfikuj niezależnie historyczne programy migracyjne wydania urzędującego za pomocą
   `reviewRegistryCliRelease` z pakietu `@omnitron-dev/omnitron/recovery-review`.
2. **Zakwalifikuj zestaw wydań:** `pnpm exec xec migrate-release plan` zapisuje
   ręczną definicję Pipeline dla wydań A, B i C oraz commita sondy protokołu 3
   (w przypadku użycia delty handlerów przekazuj spójnie `--approval` i
   `--approval-sha256` w poleceniach `plan`, `enrollment`, `review` oraz `apply`).
3. **Wyeksportuj i porównaj dane wejściowe rejestracji:** po pomyślnym zakończeniu
   Pipeline QA polecenie `pnpm exec xec migrate-release enrollment` eksportuje
   skrót kwalifikacji oraz odcisk palca właściciela (`deploymentAuthorized: false`)
   przed powiązaniem właściciela danych na hoście.
4. **Przejrzyj i zastosuj:** uruchom `pnpm exec xec migrate-release review`, sprawdź
   zwrócony parametr `digest`, a następnie wykonaj `pnpm exec xec migrate-release apply`
   z flagą `--review <digest>` oraz świeżym identyfikatorem `--operation-id <uuid>`
   zapisanym małymi literami.

| Rozstrzygnięcie | Znaczenie |
| --- | --- |
| `accepted` | Wydanie kandydujące B przeszło weryfikację i osiągnęło stabilną gotowość (`3` kolejne zdrowe okna). |
| `returned` | Wydanie urzędujące A wznowiło działanie na oryginalnym zweryfikowanym schemacie albo wydanie powrotne C przeszło weryfikację na zaktualizowanym schemacie. |
| `cancelled` | Początkowa blokada zapisujących została odrzucona z dowodem braku zmian. |
| `held` | Nie istnieje żaden potwierdzony kolejny krok; zachowaj rezerwację i zbadaj stan za pomocą `xec migrate-release status --operation-id <uuid>`. |

### API właściciela danych — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` eksportuje prymitywy właściciela danych
PostgreSQL po stronie hosta, używane przez zarejestrowanych odbiorców
(`OmnitronPreservedDataOwner` działający przez prywatne gniazdo Unix `0600` w
`$OMNITRON_HOME/migration-owner/owner.sock`):

| Eksport | Odpowiedzialność |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Powiązanie zatwierdzonego obiektu `MigrationContext` (`qualification`, `layout`), UUID operacji, `MigrationDataHost` oraz `PostgresMigrationStore` z lokalnym uwierzytelnionym gniazdem właściciela Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Odizolowanie ról zapisujących PostgreSQL w bazach danych oraz odczyt stanu bariery |
| `PostgresMigrationStore` / `observePostgresMigration` | Trwałe zapisywanie potwierdzeń poleceń, weryfikacja partycji miesięcznych oraz obserwacja fizycznego stanu schematu i historii |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Wykonywanie zweryfikowanych przejść zachowanych migracji oraz obliczanie kanonicznych skrótów przeglądu SHA-256 |
| `reviewRegistryCliRelease` | Weryfikacja historycznych programów migracyjnych wydanych przez rejestr względem przypięć źródeł, SDK i pliku blokady (`RegistryCliReleaseRequest`) |

Zobacz [kontrakt zainstalowanego właściciela danych](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md),
aby zapoznać się z trybami awarii, regułami uzgadniania oraz granicami odzyskiwania.

## Użycie programistyczne i granice odpowiedzialności {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` stanowi wielokrotnego użytku warstwę
operacyjną narzędzia CLI. Zarządza zamykaniem połączeń i zwraca informacje o integralności.
Bezpośrednie mechanizmy uruchamiające udostępniają metody `up`, `upTo`, `down`, `reset`,
`inspect`, `baseline` oraz `adoptChecksums`. `createMigrationRunnerWithPlugins` dodaje
haki cyklu życia bez zmiany silnika wykonawczego. Użyj `migrationSqlClient(db)` do
parametryzowanych zapytań SQL na bieżącym połączeniu mechanizmu uruchamiającego.
`loadMigrationFiles(directory)` współdzieli plikowy loader Node z CLI kompatybilności
i zachowuje jawnie wyeksportowane sumy kontrolne. `migrationLockKey(databaseName)`
odtwarza historyczną tożsamość blokady tego CLI dla haków startowych; zachowuj tę
samą tożsamość we wszystkich punktach wejścia.

Kysera pozostaje niezależnie instalowalna i odpowiada za mechanizmy persystencji.
Titan dodaje wstrzykiwanie zależności (DI), cykl życia połączeń oraz kontekst transakcji
otoczenia. Omnitron dostarcza ustawienia operacyjne, polecenia i diagnostykę.
Aplikacje odpowiadają za zmiany schematu oraz domenowe transformacje danych. Console
konsumuje wyniki RPC; nie posiada własnego silnika migracji i nigdy nie jest
właścicielem poświadczeń bazy danych.

Informacje o odzyskiwaniu i dostarczaniu powiadomień znajdziesz w sekcji [Diagnostyka operacyjna](diagnostics.md).
