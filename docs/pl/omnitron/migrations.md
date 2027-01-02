---
id: "pl/omnitron/migrations"
slug: "/pl/docs/omnitron/migrations"
title: "Migracje baz danych"
description: "Definiowanie, inspekcja i wykonywanie migracji baz danych za pomocą wspólnego API i CLI platformy Omnitron."
locale: "pl"
canonicalId: "omnitron/migrations"
canonicalSha256: "0ae64bf1e2ead1ff"
---

# Migracje baz danych {#database-migrations}

Używaj `@omnitron-dev/omnitron/migration` do definiowania, wykonywania i
inspekcji migracji. Polecenie `omnitron migrate` korzysta z tego samego API.
Aplikacje nie potrzebują osobnej zależności Kysera ani drugiego CLI do migracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zainstaluj Omnitron oraz sterownik używany przez Twoją aplikację. Poniższy
przykład dla PostgreSQL wypożycza pulę połączeń przez wąski adapter; nie
inicjalizuje Titan DI ani nie uruchamia demona.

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

Flaga `--config path/to/config.ts` wybiera inną konfigurację. Domyślnym
poleceniem jest `status`; inspekcja nigdy nie aplikuje migracji. Flaga
`--daemon` jawnie wskazuje rejestr i bazę danych demona — nie można jej łączyć z
`--config`. Opcja `--to NAME` aplikuje prefiks włącznie ze wskazaną migracją;
`--steps N` obowiązuje tylko dla polecenia `down`. Nieprawidłowe lub sprzeczne
argumenty kończą się błędem jeszcze przed otwarciem bazy danych.

Polecenie `verify` zwraca kod wyjścia 2 w przypadku zmienionych definicji,
brakujących plików **lub nieznanych sum kontrolnych**. Poprawna operacja kończy
się kodem 0; pozostałe błędy zwracają niezerowy kod wyjścia oraz zawierają
przyczynę i wskazówki naprawcze. Wyjście JSON stosuje standardowy kontrakt
platformy Omnitron: `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Bezpośredni zapis migracji z poziomu CLI jest dozwolony wyłącznie przy samodzielnych uprawnieniach do sterowania cyklem życia. Na zarejestrowanym kontrolerze do zmian schematu demona użyj [planu schematu backendu](./cli.md#backend-replacement). W samodzielnym ekosystemie udostępniającym skrypty migracyjne pakietów polecenie `omnitron infra migrate --dry-run` wyświetla wyznaczone pakiety w kolejności zależności.

## Gwarancje i ograniczenia {#guarantees-and-limits}

| Mechanizm | Zachowanie |
| --- | --- |
| Wykonywanie | Kysera jest jedynym silnikiem wykonawczym, obejmującym również CLI oraz API zgodności Titan |
| Blokady w PostgreSQL | Jedno przypięte połączenie utrzymuje blokadę doradczą (advisory lock) i wykonuje migracje; działa również pula z jednym połączeniem |
| Domyślna atomowość | Treść każdej migracji, wpis w historii i suma kontrolna są zatwierdzane razem |
| Atomowość wsadowa | Tryb `transactionMode: 'batch'` zatwierdza całą operację jednocześnie; wymaga transakcji i przerywania przy błędach |
| Inspekcja | Polecenia `status`, `inspect` i uruchomienia próbne (dry run) nie tworzą tabel ani nie przejmują historii |
| Integralność | Definicje SQL mają skróty zawartości; dowolne funkcje zwrotne muszą dostarczać stabilną wartość `checksum` |
| Wycofywanie (rollback) | Brakujące definicje lub brakujące procedury `down` odrzucają cały plan przed wykonaniem jakiegokolwiek wycofania |
| Ponawianie | Brak ślepego ponawiania po niejednoznacznym błędzie połączenia; najpierw sprawdź trwałą historię |
| Sprzątanie zasobów | Polecenia zamykają posiadane połączenia i zachowują zarówno błędy operacji, jak i błędy zamykania |

Nowe uruchomienia migracji PostgreSQL demona oraz lokalnego SQLite zapisują sumy
kontrolne przez ten sam silnik. Starsze proceduralne definicje demona zawierają
zadeklarowane skróty źródłowe SHA-256, weryfikowane względem niezmiennych plików
źródłowych w CI; transpilacja ani ścieżki instalacji ich nie zmieniają. Nowe
definicje SQL używają `defineSqlMigration` do wyliczania skrótu bezpośrednio na
podstawie kodu SQL.

Świeża baza danych musi przejść `omnitron --json migrate up --daemon`, a
następnie `omnitron --json migrate verify --daemon`. Starsze wiersze dziennika
bez sum kontrolnych pozostają w stanie `unverified`: ani inspekcja, ani kolejne
`up` nie wymyślają historycznej integralności ani nie nadpisują zapisanych
czasów wykonania. Dodanie deklaracji sumy kontrolnej nie przepisuje treści
istniejących migracji ani ich historii. Aktualizacja demona zawierającego takie
deklaracje wymaga procesu guardian obsługującego
[weryfikowane przejście metadanych](./backend-handoff.md#checksum-metadata-on-existing-migrations).
Nowa wersja CLI zgłasza starszy proces guardian jeszcze przed zmianą stanu
cyklu życia; jest to oddzielne od zastosowania migracji schematu lub przejęcia
historycznych skrótów.

PostgreSQL i SQLite obsługują transakcyjne zmiany schematu. Operacje DDL w MySQL
mogą zatwierdzać się niejawnie, dlatego tryb wsadowy odrzuca MySQL. SQLite nie
ma międzyprocesowej blokady doradczej: współbieżne operacje zapisu mogą
zakończyć się błędem zajętości bazy (busy). Serializuj wdrożenia i jawnie
obsługuj ten błąd. Proces będący właścicielem puli sterownika musi obserwować
jej asynchroniczne zdarzenia błędów, a także odrzucone promisy zapytań.

Tryb wsadowy przyjmuje główny uchwyt bazy danych, a nie transakcję należącą do
wywołującego. Hooki zakończenia wtyczek uruchamiają się po zatwierdzeniu wsadu.
`MigrationHookError.applied` oznacza, że zmiana w bazie danych została
zatwierdzona mimo błędu obserwatora: nie uruchamiaj ponownie treści migracji,
aby naprawić obserwatora.

## Adopcja istniejącej aplikacji {#adopt-an-existing-application}

Zachowaj wdrożony dziennik, nazwy wersji, kodowanie sum kontrolnych i
identyfikator blokady. Nie twórz drugiego dziennika ani nie wnioskuj o wykonaniu
migracji wyłącznie na podstawie istnienia tabel.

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

Tekstowe identyfikatory blokad korzystają z funkcji `hashtext` w PostgreSQL,
zachowując zgodność z aplikacjami, które wcześniej używały
`pg_advisory_xact_lock(hashtext(...))`. Nie zmieniaj tego identyfikatora
podczas wdrożenia kroczącego (rolling deployment). Nowe aplikacje stosują sumę
kontrolną zapisaną bezpośrednio w wierszu (inline) oraz monotoniczną kolumnę
`execution_order`; istniejące dzienniki muszą jawnie wskazać swój rzeczywisty
układ. Adapter odrzuca żądaną kolumnę porządkującą, jeśli ona nie istnieje.
Wyszukiwanie historii w PostgreSQL podąża za `search_path` połączenia; jawnie
podany parametr `schema` przypina dziennik do wskazanego schematu. Skonfigurowana
tabela pomocnicza (sidecar) na sumy kontrolne jest tworzona wyłącznie przy
zapisie; inspekcja nigdy jej nie tworzy. Własne metody `MigrationHistory`
obsługują istniejące ograniczenia przechowywania danych bez konieczności ponownej
implementacji wykonywania, transakcji ani blokad.

Historyczny wiersz pozbawiony sumy kontrolnej jest **niezweryfikowany**, co nie
dowodzi niezmienionego kodu źródłowego. Po przeglądzie zastosowanych artefaktów
użyj jawnych metod runnera `adoptChecksums()` lub `baseline(names)`. Obie
pobierają blokadę migracji i żadna z nich nie nadpisuje istniejącego skrótu.
Operacja baseline zapisuje wykonanie bez uruchamiania treści migracji, dlatego
wymaga dowodu, że schemat jest już zgodny.

Funkcje `createHardenedRunner` oraz `runMigrationCli` zachowują poprzedni
format dziennika, blokady i sumy kontrolnej kodu źródłowego funkcji z platformy
Titan na potrzeby istniejących wdrożeń. Zachowania typu trust-on-first-use oraz
obsługa rozbieżności przy wycofywaniu (rollback-drift) pozostają politykami
zgodności; nowe aplikacje powinny korzystać z `createMigrationRunner`. Starsze
konstruktory błędów są eksportowane jako `LegacyMigrationLockError` i
`LegacyMigrationChecksumError`.

## Migracje należące do stosu {#stack-owned-migrations}

Zależność od bazy danych nie uprawnia do zmian schematu. Zadeklaruj jednego
właściciela migracji za pomocą aliasu aplikacji; nazwa bazy danych i katalog
pakietu mogą się różnić:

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
jest eksportowany z `@omnitron-dev/omnitron`. Każdy moduł eksportuje istniejącą
funkcję `defineMigrationConfig` pokazaną powyżej. Jego adapter historii,
kodowanie sum kontrolnych i blokada pozostają niezależne; tablica określa
kolejność wykonywania, a nie scalony dziennik.

Ścieżka `config` jest względna wobec zadeklarowanego `cwd` aplikacji. Zwykła
kompilacja pakietu musi wyemitować `releaseConfig` wewnątrz skompilowanego
ładunku (payload). Wybrane wydania lokalne oraz wdrożenia zdalne wykorzystują
dokładnie ten element zweryfikowanego artefaktu. Brakujące, zmienione lub
wychodzące poza katalog artefaktu elementy blokują wykonanie; zaimportowany
alias zachowuje pakiet swojego producenta. Nie ma mechanizmu awaryjnego powrotu
do repozytorium źródłowego ani do innego migratora.

Ten sam znormalizowany plan napędza lokalne uruchamianie, zdalne wdrażanie i
diagnostykę. Przed udostępnieniem zasobów (provisioning) lokalny stos sprawdza
poprawność własności, ścieżek oraz wyznaczonych celów połączeń. Przed pierwszym
połączeniem migracyjnym każda konfiguracja jest importowana, a jej definicje są
rozwiązywane w odizolowanym procesie potomnym. Fabryki definicji mogą wyłącznie
wczytywać definicje; za tworzenie połączenia odpowiada `connect()`. Następnie
wykonanie korzysta z `executeMigrationOperation` pochodzącego z własnego SDK
aplikacji. Funkcje zwrotne SQL oraz połączeń nadal mogą zakończyć się błędem w
czasie wykonania; wstępna kontrola (preflight) nie gwarantuje powodzenia
migracji.

Konfiguracja otrzymuje pełny, rozwiązany adres `DATABASE_URL` wraz z opcjami TLS
i sesji. Ścieżka bazy danych musi odpowiadać zadeklarowanej bazie. Parametry
zapytania (query options) nie mogą nadpisywać hosta, portu, bazy danych ani
poświadczeń z adresu URL. Sprzeczni właściciele tego samego wyznaczonego celu
powodują odrzucenie planu. Rozwiązywanie sekretów z zarządzanego sejfu (vault)
pozostaje częścią istniejącego kontraktu środowiska stosu; sekrety nigdy nie są
przekazywane jako argumenty poleceń.

Przygotowanie migracji waliduje `settings.appEnv` względem każdej aplikacji w
stosie jeszcze przed wyborem właścicieli migracji. Aplikacje niewykonujące
migracji mogą mieć własne nadpisania środowiska; nieznana nazwa aplikacji nadal
powoduje odrzucenie planu. Każdy wybrany migrator otrzymuje wyłącznie własne,
rozwiązane środowisko aplikacji, w tym zarządzane sekrety, zamiast środowiska
pozostałych członków stosu.

Wszystkie żądane programy są przygotowywane przed wykonaniem któregokolwiek z
nich. Nieudana migracja blokuje aktywację kandydującej aplikacji, a przerwana
migracja nigdy nie jest ponawiana automatycznie. Wcześniej zatwierdzone rejestry
pozostają zatwierdzone: nie istnieje globalna transakcja obejmująca wiele
rejestrów ani baz danych. Stosuj kompatybilne zmiany schematu, kopie zapasowe
oraz polecenia `status`/`verify`, zanim zdecydujesz, jak wznowić pracę.

Jawni właściciele migracji na zdalnych stosach muszą znajdować się na jednym,
jednoznacznym węźle przetwarzanym przed konsumentami. Kilku właścicieli
rozproszonych po różnych węzłach powoduje odrzucenie planu przed udostępnieniem
zasobów: obecna ścieżka wdrożeniowa nie ma globalnej bariery migracyjnej.
Zreplikowana aplikacja nie jest po cichu sprowadzana do losowego właściciela
migracji.

### Istniejące skrypty {#existing-scripts}

Ustawienie `migrate: true` zachowuje konwencjonalny program
`src/database/migrate.ts` → `dist/database/migrate.js`, traktując nazwę bazy
danych jako alias aplikacji. W przypadku tego zapisu zgodności pominięte lub
główne `cwd` zachowuje wartość `apps/<database>`; inne zadeklarowane `cwd` ma
pierwszeństwo. Skrypt otrzymuje zmienną `DATABASE_URL` oraz pola połączeniowe
oryginalnego producenta z prefiksem nazwy aplikacji. Ten starszy kontrakt nie
potrafi zachować parametrów zapytania z URL i odrzuca je zamiast pomijać
ustawienia TLS lub routingu. Opcja `migrationDir`, która nigdy nie sterowała
wykonaniem, jest odrzucana ze wskazaniem, aby zadeklarować jawne powiązanie.

Brak jawnego włączenia lub wartość false oznacza brak migracji. Węzły zdalne nie
wnioskują już o uprawnieniach na podstawie `DATABASE_URL` ani obecności
konwencjonalnego skryptu. Starsze powiązania typu boolean opisują lokalną bazę
danych każdego węzła; w przypadku współdzielonej bazy użyj jawnego właściciela.
Przydziały węzłów niebędących właścicielami nigdy nie udostępniają zasobów ani
nie migrują usług swojego kontrolera.

### Podgląd i diagnostyka {#preview-and-diagnosis}

W przypadku zarejestrowanego stosu migracje są uruchamiane za pośrednictwem
kontraktu przeglądu i wykonania `OmnitronProject` w demonie
(`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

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

Dodanie `--release <id> --ledger <file>` (uporządkowana tablica JSON do 512 KiB
na program migracyjny) kieruje operację przez
`OmnitronProject.reviewReleaseMigrations` oraz `migrateRelease`, walidując
rejestr (ledger) każdego programu względem zachowanych powiązań PostgreSQL,
poddając przeglądowi co najwyżej jedną zmianę montowania bramki w trybie tylko
do odczytu (`gatewayTransition`, `activationAuthorized: false`), zgłaszając
aktywne konflikty zasobów *przed* zatrzymaniem aplikacji (oraz ponownie je
sprawdzając tuż przed wykonaniem) i dopuszczając objęte przeglądem obejście
nieznanego zrzutu wyłącznie dla kontenera PostgreSQL, którego wycofanie da się
udowodnić (`retiredBackup`).

Samo polecenie `omnitron infra migrate --stack <project>/<stack>` bez
`--dry-run`, `--status` lub jednoczesnego podania `--review <sha256>` i
`--request-id <uuid>` jest odrzucane przed otwarciem jakiegokolwiek połączenia z
bazą danych. Ponowne użycie istniejącego `--request-id` nigdy nie odtwarza
migracji; zamiast tego sprawdź jej stan poleceniem `--status <uuid>`.
Opcjonalny argument `[app]` zawęża przegląd lub wykonanie do jednego aliasu
aplikacji. Opcja `--status` zwraca niezerowy kod wyjścia za każdym razem, gdy
pole `state` w potwierdzeniu nie ma wartości `succeeded`.

Bez flagi `--stack`, w samodzielnym ekosystemie bez zarejestrowanej polityki
migracji stosu, polecenie `omnitron infra migrate [app] [--dry-run]` wyznacza
pakiety obszaru roboczego (workspace) ze skryptem `migrate` i uruchamia
`pnpm run migrate` raz na pakiet w kolejności zależności. Jawna polityka
`migrate: false` nigdy nie przełącza się na skrypty obszaru roboczego.

Diagnostyka stosu w Console oraz CLI pokazuje właścicieli i dostępność
programów bez wykonywania konfiguracji i bez otwierania połączenia z bazą
danych. Dostęp do bazy, zgodność schematu oraz ukończenie migracji pozostają
odrębnymi dowodami. Procesy robocze (workery) w czasie działania powinny
sprawdzać wymagany schemat za pomocą interfejsu API runnera w trybie tylko do
odczytu, zamiast wykonywać DDL podczas uruchamiania.

## Sprawdź wydanie powrotne przed pierwszym zapisem {#post-write-recovery}

Załóżmy, że nowe wydanie dodaje kolumnę i zaczyna do niej zapisywać dane.
Działająca wcześniej aplikacja może już nie rozumieć zapisanych wierszy.
Przed zaplanowaniem próby przejrzyj trzy opublikowane wydania.

| Rola | Pytanie |
| --- | --- |
| `incumbent` | Które wydanie obecnie obsługuje ruch? |
| `candidate` | Które pliki migracji dodaje proponowane wydanie? |
| `recovery` | Które wydanie powrotne potrafi zachować tę historię po rozpoczęciu zapisów? |

Serwerowy punkt wejścia `@omnitron-dev/omnitron/recovery-review` odczytuje
lokalne źródła Git, manifesty i archiwa. Funkcja pomocnicza zwraca ścieżki
migracji do sprawdzenia w QA.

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

Podaj `registeredRoot` jako bezwzględny fizyczny katalog konfiguracji,
a `apps` jako pełną listę aliasów artefaktów, łącznie z zasobami statycznymi.
Każda rola potrzebuje własnych wartości `release`, `manifestSha256`, `storeRoot`
oraz `sourceRoot`. Użyj bajtów opublikowanego manifestu i czystej kopii roboczej
źródeł z tym samym prefiksem konfiguracji jak zarejestrowany projekt.

Niezgodność może wskazywać na niezarejestrowane pliki, brakujące źródła lub
zmienione sumy kontrolne. Zachowaj pierwotne wykazy i zbadaj rolę, której
dotyczy problem. `reviewHistoricalMigrationScope` może wyjaśnić historyczną
granicę producenta dla obsługiwanego narzędzia pakującego. Nie daje to żadnego
uprawnienia do wdrożenia.

Ten sam punkt wejścia `@omnitron-dev/omnitron/recovery-review` eksportuje
również funkcje pomocnicze do odzyskiwania handlerów i weryfikacji transkryptu,
używane podczas kwalifikacji offline:

- `prepareHandlerRecovery(request)` oraz `stageHandlerRecoveryInputs(request, staging)`
  walidują i przygotowują dane wejściowe zmian handlerów dla wszystkich trzech ról.
- `reviewHandlerRecovery(request, proof)` sprawdza przygotowany plan
  odzyskiwania względem zarejestrowanych dowodów odtworzenia (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` waliduje przypięte dane wejściowe profilu
  esbuild (`EsbuildProfile`, `EsbuildPins`) w artefaktach wydań.
- `verifyRecoveryTranscript(input)` weryfikuje zapisany transkrypt
  odzyskiwania względem oczekiwanych wyników kwalifikacji (`RecoveryQualificationExpected`).

Pozytywny przegląd źródeł wciąż pozostawia otwartą kwestię zgodności danych.
Uruchom Pipeline kwalifikacji odzyskiwania w odizolowanym środowisku QA,
przetestuj nowe zapisy i sprawdź wydanie powrotne na tych wierszach. Zachowaj
identyfikator udanego uruchomienia i commit sondy. Zobacz
[wymagania dotyczące dowodów wydania](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/README.md#check-three-issued-releases-offline).

## Przejrzane addytywne migracje PostgreSQL i właściciel danych {#reviewed-additive-postgres-migrations}

Standardowe mechanizmy sprawdzające wdrożeń `preserve` oraz `seamless` odrzucają
dodatkowe wpisy w historii migracji. Aby zastosować przejrzaną addytywną migrację
PostgreSQL dla niezmiennego aktywnego wydania **A** (bieżącego), przygotowanego
kandydata **B** oraz odrębnego przygotowanego wydania powrotnego **C** (dzielącego
historię migracji i pliki statyczne z wydaniem B, a jednocześnie zdolnego obsługiwać
dane zapisane przez B), użyj polecenia `pnpm exec xec migrate-release` wraz z
niezależnie zainstalowanym właścicielem danych PostgreSQL na hoście docelowym.

### Wymagania wstępne {#reviewed-additive-prerequisites}

- Oddzielne loginy bazodanowe dla aplikacji i migracji z zewnętrzną kontrolą nad
  wszystkimi komponentami wykonującymi zapis.
- Zweryfikowany punkt przywracania oraz magazyn audytu na kontrolerze.
- Odizolowane dowody pełnej i przerwanej próby w QA (w tym z odtworzenia),
  wygenerowane przez przejrzaną definicję Pipeline i sprawdzone przed dołączeniem.
- Istniejące wdrożenia zachowują obecną politykę migracji do czasu jawnego
  dołączenia; CLI nie może zarejestrować właściciela danych na hoście.

### Przepływ pracy operatora {#reviewed-additive-workflow}

1. **Przygotuj wydanie powrotne z tym samym SDK (gdy to potrzebne):** użyj
   `pnpm exec xec recovery-handlers --dry-run` (a następnie `--review <digest>`),
   aby przygotować przejrzane zamienniki handlerów TypeScript względem commita B
   w prywatnej referencji Git (`refs/omnitron/recovery/handlers-<review>`),
   wyeksportuj je za pomocą `xec recovery-export` i opublikuj przez
   `xec recovery-issue`. Niezależnie zweryfikuj historyczne programy migracyjne
   bieżącego wydania za pomocą `reviewRegistryCliRelease` z
   `@omnitron-dev/omnitron/recovery-review`.
2. **Zakwalifikuj zestaw wydań:** `pnpm exec xec migrate-release plan` zapisuje
   definicję Pipeline do ręcznego uruchomienia dla wydań A, B i C oraz commita
   sondy w protokole 3 (przy użyciu delty handlerów podawaj `--approval` i
   `--approval-sha256` spójnie w poleceniach `plan`, `enrollment`, `review` i
   `apply`).
3. **Wyeksportuj i porównaj dane wejściowe dołączenia:** po pomyślnym zakończeniu
   Pipeline QA polecenie `pnpm exec xec migrate-release enrollment` eksportuje
   skrót kwalifikacji oraz odcisk właściciela (`deploymentAuthorized: false`)
   przed powiązaniem właściciela danych na hoście.
4. **Przejrzyj i zastosuj:** uruchom `pnpm exec xec migrate-release review`,
   sprawdź zwrócony `digest`, a następnie wykonaj `pnpm exec xec migrate-release apply`
   z parametrem `--review <digest>` oraz świeżym identyfikatorem
   `--operation-id <uuid>` pisanym małymi literami.

| Rozstrzygnięcie | Znaczenie |
| --- | --- |
| `accepted` | Kandydat B przeszedł weryfikację i osiągnął stabilną gotowość (`3` kolejne poprawne okna). |
| `returned` | Bieżące wydanie A wznowiło działanie na pierwotnym zweryfikowanym schemacie albo wydanie powrotne C przeszło weryfikację na zaktualizowanym schemacie. |
| `cancelled` | Początkowa blokada zapisujących została odrzucona wraz z dowodem braku zmian. |
| `held` | Nie istnieje udowodniony kolejny krok; zachowaj rezerwację i sprawdź stan za pomocą `xec migrate-release status --operation-id <uuid>`. |

### API właściciela danych — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` eksportuje prymitywy właściciela
danych PostgreSQL po stronie hosta, używane przez dołączone hosty docelowe
(`OmnitronPreservedDataOwner` przez prywatne gniazdo Unix `0600` w ścieżce
`$OMNITRON_HOME/migration-owner/owner.sock`):

| Eksport | Odpowiedzialność |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Powiązanie zatwierdzonego obiektu `MigrationContext` (`qualification`, `layout`), identyfikatora UUID operacji, `MigrationDataHost` oraz `PostgresMigrationStore` z lokalnym uwierzytelnionym gniazdem właściciela Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Blokowanie ról zapisujących PostgreSQL we wszystkich bazach danych oraz odczyt stanu bariery |
| `PostgresMigrationStore` / `observePostgresMigration` | Trwałe zapisywanie potwierdzeń poleceń, weryfikacja partycji miesięcznych oraz obserwacja fizycznego stanu schematu i historii |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Wykonywanie przejrzanych przejść zachowanych migracji i obliczanie kanonicznych skrótów przeglądowych SHA-256 |
| `reviewRegistryCliRelease` | Weryfikacja historycznych programów migracyjnych opublikowanych w rejestrze względem przypięć źródeł, SDK i pliku blokady (`RegistryCliReleaseRequest`) |

Zobacz [kontrakt zainstalowanego właściciela danych](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/PRESERVED-MIGRATIONS.md),
aby zapoznać się z trybami awarii, regułami uzgadniania i granicami odzyskiwania.

## Użycie programistyczne i granice odpowiedzialności {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` to warstwa operacyjna wielokrotnego
użytku w CLI. Odpowiada za zamykanie połączeń i zwraca informacje o integralności.
Bezpośrednie runnery udostępniają metody `up`, `upTo`, `down`, `reset`, `inspect`,
`baseline` oraz `adoptChecksums`. `createMigrationRunnerWithPlugins` dodaje hooki
cyklu życia bez zmiany silnika wykonawczego. Do parametryzowanego SQL na bieżącym
połączeniu runnera używaj `migrationSqlClient(db)`. `loadMigrationFiles(directory)`
dzieli moduł ładowania plików Node z CLI zgodności i zachowuje jawnie wyeksportowane
sumy kontrolne. `migrationLockKey(databaseName)` odtwarza historyczny identyfikator
blokady tego CLI na potrzeby hooków startowych; zachowuj ten sam identyfikator we
wszystkich punktach wejścia.

Kysera pozostaje pakietem instalowanym niezależnie i odpowiada za mechanizmy
trwałości danych. Titan dodaje DI, cykl życia połączeń oraz otaczający kontekst
transakcji (ambient). Omnitron dodaje domyślne ustawienia operacyjne, polecenia
i diagnostykę. Aplikacje odpowiadają za zmiany schematu oraz dziedzinowe
transformacje danych. Console odbiera wyniki RPC; nie zawiera silnika migracji
i nigdy nie posiada poświadczeń bazy danych.

Więcej informacji na temat odzyskiwania i dostarczania powiadomień zawiera dokument
[Diagnostyka operacyjna](diagnostics.md).
