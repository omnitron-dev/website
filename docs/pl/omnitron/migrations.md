---
id: "pl/omnitron/migrations"
slug: "/pl/docs/omnitron/migrations"
title: "Migracje baz danych"
description: "Definiuj, sprawdzaj i wykonuj migracje baz danych za pomocą wspólnego API oraz CLI Omnitron."
locale: "pl"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Migracje baz danych {#database-migrations}

Do definiowania, wykonywania i inspekcji migracji używaj `@omnitron-dev/omnitron/migration`. Polecenie `omnitron migrate` korzysta z tego samego API. Aplikacje nie potrzebują osobnej zależności Kysera ani drugiego narzędzia CLI do migracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zainstaluj Omnitron oraz sterownik używany przez Twoją aplikację. Ten przykład dla PostgreSQL wypożycza pulę połączeń przez wąski adapter; nie inicjalizuje Titan DI ani nie uruchamia demona.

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

Flaga `--config path/to/config.ts` wybiera inną konfigurację. Domyślnym poleceniem jest `status`; inspekcja nigdy nie aplikuje migracji. Flaga `--daemon` jawnie wybiera rejestr oraz bazę danych demona i nie można jej łączyć z `--config`. Opcja `--to NAME` aplikuje domknięty prefiks migracji, a `--steps N` jest prawidłowe wyłącznie dla `down`. Nieprawidłowe lub sprzeczne argumenty powodują błąd jeszcze przed otwarciem połączenia z bazą danych.

Polecenie `verify` kończy działanie kodem wyjścia 2 w przypadku zmienionych definicji, brakujących plików **lub nieznanych sum kontrolnych**. Poprawna operacja zwraca kod 0; pozostałe błędy zwracają niezerowy kod wyjścia wraz z przyczyną oraz wskazówkami dotyczącymi odzyskiwania sprawności. Wyjście JSON korzysta ze standardowego kontraktu Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Bezpośrednie operacje zapisu migracji przez CLI są dozwolone wyłącznie przy niezależnej kontroli nad cyklem życia aplikacji. Na przyłączonym kontrolerze do zmian schematu demona użyj [planu schematu backendu](./cli.md#backend-replacement). W niezależnym ekosystemie dostarczającym skrypty migracji w pakietach polecenie `omnitron infra migrate --dry-run` wyświetla rozwiązane pakiety w kolejności zależności.

## Gwarancje i ograniczenia {#guarantees-and-limits}

| Mechanizm | Zachowanie |
| --- | --- |
| Wykonywanie | Kysera utrzymuje pojedynczy silnik, obejmujący również CLI oraz API zgodności Titan |
| Blokowanie w PostgreSQL | Jedno przypięte połączenie utrzymuje blokadę doradczą i wykonuje migracje; pula z jednym połączeniem jest wystarczająca |
| Domyślna atomowość | Treść każdej migracji, wpis w historii oraz suma kontrolna są zatwierdzane wspólnie |
| Atomowość wsadowa | `transactionMode: 'batch'` zatwierdza całą operację razem; wymaga obsługi transakcji oraz zatrzymania przy błędach |
| Inspekcja | `status`, `inspect` oraz uruchomienia próbne nie tworzą tabel ani nie przejmują historii |
| Integralność | Definicje SQL mają skróty treści; dowolne wywołania zwrotne muszą dostarczać stabilną wartość `checksum` |
| Wycofywanie zmian | Brakujące definicje lub brakujące procedury `down` odrzucają cały plan przed jakimkolwiek wycofaniem |
| Ponawianie | Brak ślepego ponawiania po niejednoznacznym błędzie połączenia; najpierw sprawdź trwałą historię |
| Czyszczenie zasobów | Polecenia zamykają posiadane połączenia i zachowują błędy zarówno operacji, jak i samego czyszczenia |

Nowe uruchomienia migracji demona w PostgreSQL oraz lokalnego SQLite zapisują sumy kontrolne za pomocą tego samego silnika. Starsze definicje proceduralne demona zawierają zadeklarowane skróty źródłowe SHA-256, weryfikowane w CI względem niezmiennych plików źródłowych; transpilacja oraz ścieżki instalacji ich nie zmieniają. Nowe definicje SQL używają `defineSqlMigration`, aby wyliczać swój skrót bezpośrednio z kodu SQL.

Świeża baza danych musi przejść polecenie `omnitron --json migrate up --daemon`, a następnie `omnitron --json migrate verify --daemon`. Starsze wiersze dziennika bez sum kontrolnych pozostają w stanie `unverified`: ani inspekcja, ani kolejne `up` nie wymyślają historycznej integralności i nie nadpisują zapisanych czasów wykonania. Dodanie deklaracji sumy kontrolnej nie przepisuje istniejących treści migracji ani historii. Aktualizacja demona zawierającego te deklaracje wymaga guardiana obsługującego [sprawdzone przejście metadanych](./backend-handoff.md#checksum-metadata-on-existing-migrations). Kandydujące CLI zgłasza starszego guardiana przed zmianą stanu cyklu życia; jest to oddzielne od zastosowania migracji schematu czy przyjęcia historycznych skrótów.

PostgreSQL i SQLite obsługują transakcyjne zmiany schematu. Instrukcje DDL w MySQL mogą zatwierdzać się niejawnie, dlatego tryb wsadowy odrzuca MySQL. SQLite nie ma międzyprocesowej blokady doradczej: równoległe procesy zapisujące mogą zakończyć się błędem zajętości bazy. Szereguj wdrożenia i jawnie obsługuj ten błąd. Proces będący właścicielem puli sterownika musi nasłuchiwać zarówno jej asynchronicznych zdarzeń błędów, jak i odrzuconych obietnic zapytań.

Tryb wsadowy przyjmuje główny uchwyt bazy danych, a nie transakcję zarządzaną przez wywołującego. Haki zakończenia wtyczek uruchamiają się po zatwierdzeniu wsadu. Wartość `MigrationHookError.applied` oznacza, że zmiana w bazie danych została zatwierdzona mimo błędu obserwatora: nie uruchamiaj ponownie treści migracji, aby naprawić obserwator.

## Przejmowanie istniejącej aplikacji {#adopt-an-existing-application}

Zachowaj wdrożony dziennik, nazwy wersji, kodowanie sum kontrolnych oraz tożsamość blokady. Nie twórz drugiego dziennika ani nie wnioskuj o wykonaniu migracji na podstawie samego istnienia tabel.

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

Tekstowe identyfikatory blokad używają funkcji PostgreSQL `hashtext`, co zapewnia zgodność z aplikacjami korzystającymi wcześniej z `pg_advisory_xact_lock(hashtext(...))`. Podczas wdrożenia kroczącego pozostaw ten identyfikator bez zmian. Nowe aplikacje korzystają z wbudowanej sumy kontrolnej oraz monotonicznej kolumny `execution_order`; istniejące dzienniki muszą jawnie zadeklarować swój rzeczywisty układ. Adapter odrzuca żądaną kolumnę sortującą, jeśli nie istnieje. Wyszukiwanie historii w PostgreSQL podąża za ustawieniem `search_path` połączenia; jawne podanie `schema` przypina dziennik do wskazanego schematu. Skonfigurowana tabela pomocnicza dla sum kontrolnych jest tworzona wyłącznie przy zapisie — inspekcja nigdy jej nie tworzy. Własne metody `MigrationHistory` obsługują istniejące ograniczenia pamięci masowej bez konieczności ponownej implementacji wykonywania, transakcji czy blokowania.

Historyczny wiersz pozbawiony sumy kontrolnej jest **niezweryfikowany**, a nie stanowi dowodu na niezmienność źródła. Po zweryfikowaniu zastosowanych artefaktów użyj jawnych metod runnera `adoptChecksums()` lub `baseline(names)`. Obie pobierają blokadę migracji i żadna z nich nie nadpisuje istniejącego skrótu. Operacja baseline zapisuje wykonanie bez uruchamiania treści migracji, dlatego wymaga potwierdzenia, że schemat jest już zgodny.

Funkcje `createHardenedRunner` oraz `runMigrationCli` zachowują dotychczasowy format dziennika Titan, blokady oraz sum kontrolnych kodu źródłowego funkcji dla istniejących wdrożeń. Ich mechanizm zaufania przy pierwszym użyciu (TOFU) oraz obsługa rozbieżności przy wycofywaniu pozostają politykami zgodności; nowe aplikacje powinny korzystać z `createMigrationRunner`. Starsze konstruktory błędów są eksportowane jako `LegacyMigrationLockError` oraz `LegacyMigrationChecksumError`.

## Migracje zarządzane przez stos {#stack-owned-migrations}

Sama zależność od bazy danych nie uprawnia do wprowadzania zmian w schemacie. Zadeklaruj jednego właściciela migracji za pomocą aliasu aplikacji; nazwa bazy danych oraz katalog pakietu mogą się różnić:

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

Pojedyncze powiązanie może być obiektem zamiast tablicy. Typ `MigrationBinding` jest eksportowany z `@omnitron-dev/omnitron`. Każdy moduł eksportuje pokazaną wyżej funkcję `defineMigrationConfig`. Jego adapter historii, kodowanie sum kontrolnych oraz blokada pozostają niezależne; tablica określa kolejność wykonywania, a nie scalony dziennik.

Ścieżka `config` jest względna wobec zadeklarowanego katalogu `cwd` aplikacji. Standardowe budowanie pakietu musi wyemitować `releaseConfig` wewnątrz skompilowanego artefaktu. Wybrane wydania lokalne oraz wdrożenia zdalne wykorzystują dokładnie ten element zweryfikowanego artefaktu. Brakujące, zmienione lub wychodzące poza zakres pliki blokują wykonanie; zaimportowany alias zachowuje pakiet swojego producenta. Nie ma awaryjnego powrotu do kodu źródłowego ani innego migratora.

Ten sam znormalizowany plan steruje uruchamianiem lokalnym, zdalnym wdrażaniem oraz diagnostyką. Przed provisioningiem lokalny stos weryfikuje własność, ścieżki oraz rozwiązane docelowe połączenia. Przed nawiązaniem pierwszego połączenia migracyjnego każda konfiguracja jest importowana, a jej definicje są rozwiązywane w odizolowanym procesie potomnym. Fabryki definicji mogą wyłącznie ładować definicje; za tworzenie połączeń odpowiada `connect()`. Następnie wykonanie korzysta z `executeMigrationOperation` z własnego SDK aplikacji. Zapytania SQL oraz funkcje zwrotne połączenia wciąż mogą zawieść w czasie wykonywania; weryfikacja wstępna nie gwarantuje powodzenia migracji.

Konfiguracja otrzymuje pełny, rozwiązany adres `DATABASE_URL`, włącznie z opcjami TLS i sesji. Ścieżka bazy danych musi odpowiadać zadeklarowanej bazie. Parametry zapytania nie mogą zastępować hosta, portu, nazwy bazy ani poświadczeń z adresu URL. Sprzeczni właściciele dla tego samego rozwiązanego miejsca docelowego powodują odrzucenie planu. Rozwiązywanie sekretów z zarządzanego sejfu pozostaje częścią obowiązującego kontraktu środowiska stosu; sekrety nigdy nie są przekazywane jako argumenty poleceń.

Przygotowanie migracji sprawdza `settings.appEnv` dla każdej aplikacji w stosie jeszcze przed wyłonieniem właścicieli migracji. Aplikacje niewykonujące migracji mogą posiadać własne nadpisania zmiennych środowiskowych; nieznana nazwa aplikacji mimo to odrzuca plan. Każdy wybrany migrator otrzymuje wyłącznie swoje własne rozwiązane środowisko aplikacji, w tym zarządzane sekrety, a nie środowisko pozostałych członków stosu.

Wszystkie żądane programy są przygotowywane przed uruchomieniem któregokolwiek z nich. Nieudana migracja blokuje aktywację kandydującej aplikacji, a przerwana migracja nigdy nie jest ponawiana automatycznie. Wcześniej zatwierdzone rejestry pozostają zatwierdzone: nie istnieje globalna transakcja obejmująca wiele rejestrów ani baz danych. Przed podjęciem decyzji o sposobie wznowienia korzystaj z kompatybilnych zmian schematu, kopii zapasowych oraz poleceń `status`/`verify`.

Jawni właściciele migracji w stosach zdalnych muszą znajdować się na jednym, jednoznacznym węźle przetwarzanym przed konsumentami. Wielu właścicieli rozproszonych pomiędzy różnymi węzłami powoduje odrzucenie planu jeszcze przed provisioningiem: obecna ścieżka wdrażania nie posiada globalnej bariery migracyjnej. Replikowana aplikacja nie jest po cichu redukowana do arbitralnego właściciela migracji.

### Istniejące skrypty {#existing-scripts}

Ustawienie `migrate: true` zachowuje konwencjonalny program `src/database/migrate.ts` → `dist/database/migrate.js`, przyjmując nazwę bazy danych jako alias aplikacji. W tym zapisie zgodności pominięte lub główne `cwd` utrzymuje ścieżkę `apps/<database>`; inne zadeklarowane `cwd` ma pierwszeństwo. Skrypt otrzymuje `DATABASE_URL` oraz pola połączenia z prefiksem aplikacji oryginalnego producenta. Ten starszy kontrakt nie potrafi zachować parametrów zapytania URL i odrzuca je zamiast pomijać ustawienia TLS lub routingu. Opcja `migrationDir`, która nigdy nie sterowała wykonywaniem, jest odrzucana ze wskazówką zadeklarowania jawnego powiązania.

Brak deklaracji lub ustawienie na false oznacza brak migracji. Węzły zdalne nie wnioskują już uprawnień na podstawie `DATABASE_URL` ani obecności konwencjonalnego skryptu. Starsze powiązania logiczne opisują lokalną bazę danych każdego węzła; w przypadku współdzielonej bazy danych użyj jawnego właściciela. Alokacje węzłów niebędących właścicielami nigdy nie tworzą ani nie migrują usług swojego kontrolera.

### Podgląd i diagnostyka {#preview-and-diagnosis}

W przypadku zarejestrowanego stosu migracje działają przez kontrakt przeglądu i wykonywania `OmnitronProject` w demonie (`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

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
```

Samo wywołanie `omnitron infra migrate --stack <project>/<stack>` bez `--dry-run`, `--status` albo jednocześnie `--review <sha256>` i `--request-id <uuid>` jest odrzucane jeszcze przed otwarciem jakiegokolwiek połączenia z bazą danych. Ponowne użycie istniejącego `--request-id` nigdy nie powtarza migracji; zamiast tego sprawdź jej stan za pomocą `--status <uuid>`. Opcjonalny argument `[app]` zawęża przegląd lub wykonanie do jednego aliasu aplikacji. Opcja `--status` kończy działanie niezerowym kodem wyjścia za każdym razem, gdy pole `state` w potwierdzeniu nie ma wartości `succeeded`.

Bez flagi `--stack`, w niezależnym ekosystemie niemającym zarejestrowanej polityki migracji stosu, polecenie `omnitron infra migrate [app] [--dry-run]` rozwiązuje pakiety przestrzeni roboczej ze skryptem `migrate` i uruchamia `pnpm run migrate` raz na pakiet w kolejności zależności. Jawna polityka `migrate: false` nigdy nie przechodzi awaryjnie do skryptów przestrzeni roboczej.

Diagnostyka stosu w Console i CLI pokazuje właścicieli oraz dostępność programów bez uruchamiania plików konfiguracyjnych ani otwierania połączenia z bazą danych. Dostęp do bazy danych, zgodność schematu oraz ukończenie migracji pozostają osobnymi dowodami weryfikacji. Workery uruchomieniowe powinny sprawdzać wymagany schemat za pomocą API runnera tylko do odczytu zamiast stosować DDL podczas startu.

## Sprawdzenie wydania powrotnego przed pierwszym zapisem {#post-write-recovery}

Załóżmy, że nowe wydanie dodaje kolumnę i zaczyna do niej zapisywać. Poprzednio
uruchomiona aplikacja może już nie rozumieć zapisanych wierszy. Przed
zaplanowaniem próby zweryfikuj trzy wydane wersje.

| Rola | Pytanie |
| --- | --- |
| `incumbent` | Które wydanie obecnie obsługuje ruch? |
| `candidate` | Jakie pliki migracji dodaje proponowane wydanie? |
| `recovery` | Które wydanie powrotne potrafi zachować tę historię po rozpoczęciu zapisów? |

Punkt wejścia po stronie serwera `@omnitron-dev/omnitron/recovery-review`
odczytuje lokalne źródła Git, manifesty i archiwa. Ten moduł pomocniczy zwraca
ścieżki migracji do zbadania w QA.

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

Podaj `registeredRoot` jako bezwzględny fizyczny katalog konfiguracji, a `apps`
jako kompletną listę aliasów artefaktów, w tym ładunków statycznych. Każda rola
potrzebuje własnych pól `release`, `manifestSha256`, `storeRoot` i
`sourceRoot`. Wykorzystaj wydane bajty manifestu oraz czyste źródła z
repozytorium o prefiksie konfiguracji zgodnym z projektem w rejestrze.

Niezgodność może wskazywać na niezarejestrowane pliki, brakujące źródła lub
zmienione sumy kontrolne. Zachowaj oryginalne zestawienia i zbadaj rolę, której
dotyczy problem. Funkcja `reviewHistoricalMigrationScope` może wyjaśnić
historyczną granicę producenta dla obsługiwanego pakera. Nie daje ona jednak
zezwolenia na wdrożenie.

Ten sam punkt wejścia `@omnitron-dev/omnitron/recovery-review` eksportuje
również funkcje pomocnicze do odzyskiwania handlerów i weryfikacji transkryptów,
używane podczas kwalifikacji offline:

- `prepareHandlerRecovery(request)` oraz `stageHandlerRecoveryInputs(request, staging)`
  walidują i przygotowują dane wejściowe zmian handlerów dla wszystkich trzech ról.
- `reviewHandlerRecovery(request, proof)` weryfikuje przygotowany plan odzyskiwania
  na podstawie zarejestrowanych dowodów odtwarzania (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` waliduje przypięte dane wejściowe profilu esbuild
  (`EsbuildProfile`, `EsbuildPins`) we wszystkich artefaktach wydania.
- `verifyRecoveryTranscript(input)` weryfikuje zarejestrowany transkrypt odzyskiwania
  względem oczekiwanych wyników kwalifikacji (`RecoveryQualificationExpected`).

Pomyślny przegląd źródeł wciąż pozostawia otwartą kwestię zgodności danych.
Uruchom potok kwalifikacji odzyskiwania w odizolowanym środowisku QA, przetestuj
nowe zapisy i sprawdź działanie wydania powrotnego na tych wierszach. Zachowaj
identyfikator pomyślnego przebiegu oraz commit sondy. Zobacz
[wymagania dotyczące dowodów wydania](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Użycie programowe i granice odpowiedzialności {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` to warstwa operacyjna CLI
przeznaczona do wielokrotnego użycia. Odpowiada za zamykanie połączeń i zwraca
informacje o spójności. Bezpośrednie runnery udostępniają metody `up`, `upTo`,
`down`, `reset`, `inspect`, `baseline` oraz `adoptChecksums`. Funkcja
`createMigrationRunnerWithPlugins` dodaje hooki cyklu życia bez modyfikowania
silnika wykonawczego. Do parametryzowanych zapytań SQL na bieżącym połączeniu
runnera użyj `migrationSqlClient(db)`. Funkcja `loadMigrationFiles(directory)`
współdzieli z CLI zgodności moduł ładowania plików Node i zachowuje jawnie
wyeksportowane sumy kontrolne. `migrationLockKey(databaseName)` odtwarza
historyczną tożsamość blokady tego CLI na potrzeby hooków startowych; zachowaj
tę samą tożsamość we wszystkich punktach wejścia.

Kysera pozostaje niezależnie instalowalna i odpowiada za mechanizmy
trwałości danych. Titan dodaje DI, cykl życia połączeń oraz kontekst
transakcji w tle (ambient transaction context). Omnitron dostarcza domyślne
ustawienia operacyjne, polecenia i diagnostykę. Aplikacje odpowiadają za
zmiany schematu oraz domenowe transformacje danych. Konsola odbiera wyniki
RPC; nie ma silnika migracji i nigdy nie przechowuje poświadczeń bazy danych.

Informacje o odzyskiwaniu i dostarczaniu powiadomień znajdziesz w sekcji [Diagnostyka operacyjna](diagnostics.md).
