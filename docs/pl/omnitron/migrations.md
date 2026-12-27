---
id: "pl/omnitron/migrations"
slug: "/pl/docs/omnitron/migrations"
title: "Migracje baz danych"
description: "Definiowanie, inspekcja i wykonywanie migracji baz danych za pomocą współdzielonego API i CLI Omnitron."
locale: "pl"
canonicalId: "omnitron/migrations"
canonicalSha256: "33568be0a7751c7b"
---

# Migracje baz danych {#database-migrations}

Użyj `@omnitron-dev/omnitron/migration` do definiowania, wykonywania oraz inspekcji migracji. Polecenie `omnitron migrate` korzysta z tego samego API. Aplikacje nie potrzebują osobnej zależności od Kysery ani drugiego narzędzia CLI do migracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zainstaluj Omnitron oraz sterownik używany przez Twoją aplikację. Ten przykład dla PostgreSQL pożycza pulę połączeń przez wąski adapter; nie inicjalizuje Titan DI ani nie uruchamia demona.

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

Flaga `--config path/to/config.ts` wybiera inną konfigurację. Domyślnym poleceniem jest `status`; inspekcja nigdy nie aplikuje migracji. Flaga `--daemon` jawnie wybiera rejestr i bazę danych demona i nie można jej łączyć z `--config`. Flaga `--to NAME` aplikuje prefiks włącznie ze wskazaną migracją, a `--steps N` jest prawidłowa tylko dla `down`. Nieprawidłowe lub sprzeczne argumenty powodują błąd jeszcze przed otwarciem bazy danych.

Polecenie `verify` kończy działanie z kodem wyjścia 2 w przypadku zmienionych definicji, brakujących plików **lub nieznanych sum kontrolnych**. Pomyślna operacja kończy się kodem 0; pozostałe błędy zwracają niezerowy kod wyjścia i zawierają przyczynę oraz wskazówki dotyczące odzyskania sprawności. Wyjście JSON korzysta ze standardowego kontraktu Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Bezpośrednie operacje zapisu migracji przez CLI wymagają samodzielnych uprawnień cyklu życia. Na zarejestrowanym kontrolerze do zmian schematu demona użyj [planu schematu backendu](./cli.md#backend-replacement). W samodzielnym ekosystemie udostępniającym pakietowe skrypty migracji polecenie `omnitron infra migrate --dry-run` wyświetla listę rozwiązanych pakietów w kolejności zależności.

## Gwarancje i ograniczenia {#guarantees-and-limits}

| Mechanizm | Zachowanie |
| --- | --- |
| Wykonywanie | Kysera dostarcza jeden wspólny silnik, w tym dla CLI oraz API zgodności Titan |
| Blokady PostgreSQL | Jedno przypięte połączenie utrzymuje blokadę doradczą (advisory lock) i wykonuje migracje; pula z jednym połączeniem jest wystarczająca |
| Domyślna atomowość | Treść każdej migracji, wiersz historii i suma kontrolna są zatwierdzane razem |
| Atomowość wsadowa | Tryb `transactionMode: 'batch'` zatwierdza całą operację jednocześnie; wymaga obsługi transakcji i zatrzymywania przy błędach |
| Inspekcja | Polecenia `status`, `inspect` oraz uruchomienia próbne (dry run) nie tworzą tabel ani nie przejmują historii |
| Integralność | Definicje SQL mają skróty zawartości; dowolne wywołania zwrotne (callback) muszą dostarczać stabilną wartość `checksum` |
| Wycofywanie | Brakujące definicje lub brakujące procedury obsługi `down` odrzucają cały plan przed jakimkolwiek wycofaniem |
| Ponawianie | Brak ślepych ponowień po niejednoznacznym błędzie połączenia; najpierw sprawdź trwałą historię |
| Czyszczenie | Polecenia zamykają własne połączenia i zachowują zarówno błędy operacji, jak i błędy zamykania |

Nowe uruchomienia migracji PostgreSQL demona oraz lokalnego SQLite rejestrują sumy kontrolne za pośrednictwem tego samego silnika. Starsze proceduralne definicje demona zawierają zadeklarowane skróty źródła SHA-256, sprawdzane w CI względem ich niezmiennych plików źródłowych; ścieżki transpilacji i instalacji ich nie zmieniają. Nowe definicje SQL używają `defineSqlMigration` do wyliczania skrótu bezpośrednio z kodu SQL.

Świeża baza danych musi przejść `omnitron --json migrate up --daemon`, a następnie `omnitron --json migrate verify --daemon`. Starsze wiersze dziennika bez sum kontrolnych pozostają w stanie `unverified`: ani inspekcja, ani kolejne uruchomienie `up` nie tworzy sztucznej historycznej integralności ani nie nadpisuje zapisanych czasów wykonania. Dodanie deklaracji sumy kontrolnej nie przepisuje istniejących treści migracji ani historii. Aktualizacja demona z takimi deklaracjami wymaga guardiana obsługującego [sprawdzane przejście metadanych](./backend-handoff.md#checksum-metadata-on-existing-migrations). Kandydujące CLI zgłasza starszego guardiana przed zmianą stanu cyklu życia; jest to oddzielne od zastosowania migracji schematu czy przyjęcia historycznych skrótów.

PostgreSQL i SQLite obsługują transakcyjne zmiany schematu. Instrukcje DDL w MySQL mogą zatwierdzać się niejawnie, dlatego tryb wsadowy odrzuca MySQL. SQLite nie ma międzyprocesowej blokady doradczej: równolegli zapisujący mogą zakończyć działanie z błędem zajętości (busy). Szereguj wdrożenia i jawnie obsługuj ten błąd. Proces będący właścicielem puli sterownika musi obserwować jej asynchroniczne zdarzenia błędów, a także odrzucone promisy zapytań.

Tryb wsadowy przyjmuje główny uchwyt bazy danych, a nie transakcję należącą do wywołującego. Haki zakończenia wtyczek uruchamiają się po zatwierdzeniu wsadu. Błąd `MigrationHookError.applied` oznacza, że zmiana w bazie danych została zatwierdzona mimo awarii obserwatora: nie uruchamiaj ponownie treści migracji w celu naprawy obserwatora.

## Przejmowanie istniejącej aplikacji {#adopt-an-existing-application}

Zachowaj wdrożony dziennik, nazwy wersji, kodowanie sum kontrolnych oraz tożsamość blokady. Nie twórz drugiego dziennika ani nie wnioskuj wykonania na podstawie istnienia tabel.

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

Tekstowe tożsamości blokad używają funkcji PostgreSQL `hashtext`, co jest zgodne z aplikacjami korzystającymi wcześniej z `pg_advisory_xact_lock(hashtext(...))`. Utrzymuj tę tożsamość niezmienioną podczas wdrożeń kroczących (rolling deployment). Nowe aplikacje używają sumy kontrolnej inline oraz monotonicznej kolumny `execution_order`; istniejące dzienniki muszą jawnie wskazać swój rzeczywisty układ. Adapter odrzuca żądaną kolumnę porządkującą, jeśli ta nie istnieje. Wyszukiwanie historii PostgreSQL podąża za ustawieniem `search_path` połączenia; jawne podanie `schema` przypina dziennik do tego schematu. Skonfigurowana tabela pomocnicza sum kontrolnych (sidecar) jest tworzona wyłącznie podczas zapisu; inspekcja nigdy jej nie tworzy. Niestandardowe metody `MigrationHistory` obsługują istniejące ograniczenia pamięci masowej bez ponownej implementacji wykonywania, transakcji ani blokowania.

Historyczny wiersz pozbawiony sumy kontrolnej jest **niezweryfikowany**, a nie dowodem na brak zmian w źródle. Po zweryfikowaniu zastosowanych artefaktów użyj jawnych metod runnera `adoptChecksums()` lub `baseline(names)`. Obie pobierają blokadę migracji i żadna nie nadpisuje istniejącego skrótu. Operacja baseline rejestruje wykonanie bez uruchamiania treści migracji, więc wymaga potwierdzenia, że schemat jest już zgodny.

Funkcje `createHardenedRunner` i `runMigrationCli` zachowują poprzedni format dziennika, blokady oraz sum kontrolnych kodu źródłowego funkcji z Titan dla istniejących wdrożeń. Ich zachowania trust-on-first-use oraz rollback-drift pozostają politykami zgodności; nowe aplikacje powinny korzystać z `createMigrationRunner`. Starsze konstruktory błędów są eksportowane jako `LegacyMigrationLockError` oraz `LegacyMigrationChecksumError`.

## Migracje zarządzane przez stos {#stack-owned-migrations}

Zależność od bazy danych nie uprawnia do wprowadzania zmian schematu. Zadeklaruj jednego właściciela migracji za pomocą jego aliasu aplikacji; nazwa bazy danych i katalog pakietu mogą się różnić:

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

Pojedyncze powiązanie może być obiektem zamiast tablicy. Typ `MigrationBinding` jest eksportowany z `@omnitron-dev/omnitron`. Każdy moduł eksportuje pokazaną wyżej funkcję `defineMigrationConfig`. Jego adapter historii, kodowanie sum kontrolnych i blokada pozostają niezależne; tablica określa kolejność wykonywania, a nie połączony dziennik.

Ścieżka `config` jest względna wobec zadeklarowanego katalogu `cwd` aplikacji. Standardowe budowanie pakietu musi wyemitować `releaseConfig` w skompilowanym pakiecie wynikowym. Wybrane wydania lokalne oraz wdrożenia zdalne wykorzystują dokładnie ten element zweryfikowanego artefaktu. Brakujące, zmienione lub wykraczające poza katalog docelowy elementy uniemożliwiają wykonanie; zaimportowany alias zachowuje pakiet swojego producenta. Nie ma awaryjnego powrotu do kodu źródłowego ani do innego migratora.

Ten sam znormalizowany plan napędza lokalne uruchamianie, zdalne wdrażanie oraz diagnostykę. Przed provisioningiem lokalny stos waliduje własność, ścieżki oraz rozwiązane docelowe połączenia. Przed pierwszym połączeniem migracyjnym każda konfiguracja jest importowana, a jej definicje są rozwiązywane w odizolowanym procesie potomnym. Fabryki definicji mogą wyłącznie ładować definicje; za tworzenie połączeń odpowiada `connect()`. Następnie wykonanie korzysta z `executeMigrationOperation` z własnego SDK aplikacji. Zapytania SQL oraz funkcje zwrotne połączeń nadal mogą zawieść w czasie wykonania; walidacja wstępna (preflight) nie gwarantuje powodzenia migracji.

Konfiguracja otrzymuje pełny rozwiązany adres `DATABASE_URL`, w tym opcje TLS oraz sesji. Ścieżka bazy danych musi odpowiadać zadeklarowanej bazie danych. Parametry zapytania w URL nie mogą zastępować hosta, portu, bazy danych ani poświadczeń. Konfliktujący właściciele tego samego rozwiązanego celu odrzucają plan. Rozwiązywanie zarządzanego skarbca (vault) pozostaje częścią istniejącego kontraktu środowiskowego stosu; sekrety nigdy nie są przekazywane jako argumenty poleceń.

Przygotowanie migracji waliduje `settings.appEnv` względem każdej aplikacji w stosie przed wybraniem właścicieli migracji. Aplikacje niemigrujące mogą mieć własne nadpisania środowiska; nieznana nazwa aplikacji nadal odrzuca plan. Każdy wybrany migrator otrzymuje wyłącznie własne rozwiązane środowisko aplikacji, włącznie z zarządzanymi sekretami, a nie środowisko pozostałych członków stosu.

Wszystkie żądane programy są przygotowywane przed uruchomieniem któregokolwiek z nich. Nieudana migracja blokuje aktywację kandydującej aplikacji, a przerwana migracja nigdy nie jest ponawiana automatycznie. Wcześniej zatwierdzone rejestry pozostają zatwierdzone: nie istnieje globalna transakcja obejmująca różne rejestry ani bazy danych. Stosuj zgodne wstecznie zmiany schematu, kopie zapasowe oraz `status`/`verify` przed podjęciem decyzji o sposobie wznowienia.

Jawni właściciele migracji na zdalnych stosach muszą zajmować jeden jednoznaczny węzeł, przetwarzany przed konsumentami. Wielu właścicieli rozproszonych po różnych węzłach powoduje odrzucenie planu przed provisioningiem: bieżąca ścieżka wdrażania nie posiada globalnej bariery migracji. Replikowana aplikacja nie jest po cichu redukowana do arbitralnie wybranego właściciela migracji.

### Istniejące skrypty {#existing-scripts}

Ustawienie `migrate: true` zachowuje konwencjonalny program `src/database/migrate.ts` → `dist/database/migrate.js`, z nazwą bazy danych jako aliasem aplikacji. W przypadku tego zapisu zgodności pominięte lub główne `cwd` zachowuje `apps/<database>`; inne zadeklarowane `cwd` ma pierwszeństwo. Skrypt otrzymuje `DATABASE_URL` oraz pola połączenia oryginalnego producenta z prefiksem aplikacji. Ten starszy kontrakt nie potrafi zachować opcji zapytania URL i odrzuca je, zamiast pomijać ustawienia TLS lub routingu. Pole `migrationDir`, które nigdy nie sterowało wykonywaniem, jest odrzucane z zaleceniem zadeklarowania jawnego powiązania.

Brak opcjonalnego włączenia lub wartość false oznacza brak migracji. Węzły zdalne nie wnioskują już uprawnień na podstawie `DATABASE_URL` ani obecności konwencjonalnego skryptu. Starsze powiązania logiczne opisują lokalną bazę danych każdego węzła; dla współdzielonej bazy danych użyj jawnego właściciela. Alokacje węzłów niebędących właścicielami nigdy nie provisionują ani nie migrują usług swojego kontrolera.

### Podgląd i diagnostyka {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

Samodzielne polecenie korzysta z tych samych zadeklarowanych celów oraz uporządkowanych konfiguracji. Odczytuje ono jawne środowisko aplikacji i stosu lub środowisko wywołujące; nie wymyśla domyślnych parametrów połączenia ani nie pobiera danych z zarządzanego skarbca. Zarejestrowany lub zdalny stos wymaga wybranego kontrolera. Jeśli nie istnieje polityka migracji bazy danych, starsza ścieżka `infra migrate` wywołana jawnie nadal uruchamia skrypty `migrate` pakietów przestrzeni roboczej w kolejności zależności. Jawna polityka ustawiona na false nigdy nie przechodzi awaryjnie do tych skryptów.

W wersjach Omnitron 0.4.12 oraz 0.4.13 wybranie zadeklarowanego stosu nie udostępnia rozwiązanego środowiska aplikacji właściciela temu samodzielnemu poleceniu. Jeśli adres URL bazy danych istnieje wyłącznie w tym zarządzanym środowisku, planowanie zostaje odrzucone przed uruchomieniem jakiegokolwiek SQL migracji. Zadeklarowany właściciel migracji oraz zdolność CLI do rozwiązania jego połączenia są sprawdzane osobno.

Diagnostyka stosu w Console i CLI pokazuje właścicieli oraz dostępność programów bez wykonywania konfiguracji i bez otwierania połączenia z bazą danych. Dostęp do bazy danych, zgodność schematu oraz ukończenie migracji pozostają osobnymi dowodami. Workery działające w czasie wykonania powinny sprawdzać wymagany schemat przez API runnera tylko do odczytu, zamiast wykonywać DDL podczas uruchamiania.

## Weryfikacja wydania powrotnego przed pierwszym zapisem {#post-write-recovery}

Załóżmy, że nowe wydanie dodaje kolumnę i zaczyna do niej zapisywać. Poprzednio działająca aplikacja może już nie rozumieć zapisanych wierszy. Przed zaplanowaniem próby przeanalizuj trzy opublikowane wydania.

| Rola | Pytanie |
| --- | --- |
| `incumbent` | Które wydanie obsługuje obecnie ruch? |
| `candidate` | Jakie pliki migracji dodaje proponowane wydanie? |
| `recovery` | Które wydanie powrotne potrafi zachować tę historię po rozpoczęciu zapisów? |

Serwerowy punkt wejścia `@omnitron-dev/omnitron/recovery-review` odczytuje lokalne źródła Git, manifesty oraz archiwa. Ta funkcja pomocnicza zwraca ścieżki migracji do sprawdzenia w QA.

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

Podaj `registeredRoot` jako bezwzględny fizyczny katalog konfiguracji, a `apps` jako pełną listę aliasów artefaktów, w tym ładunków statycznych. Każda rola wymaga własnych pól `release`, `manifestSha256`, `storeRoot` oraz `sourceRoot`. Użyj opublikowanych bajtów manifestu oraz czystej kopii roboczej źródeł, która ma identyczny prefiks konfiguracji jak zarejestrowany projekt.

Niezgodność może ujawnić niezarejestrowane pliki, brakujące źródła lub zmienione sumy kontrolne. Zachowaj oryginalne zestawienia i zbadaj rolę, której dotyczy problem. Funkcja `reviewHistoricalMigrationScope` potrafi wyjaśnić historyczną granicę producenta dla obsługiwanego pakowacza. Nie daje ona jednak zezwolenia na wdrożenie.

Pomyślny przegląd źródeł nadal pozostawia kwestię kompatybilności danych. Uruchom potok kwalifikacji odzyskiwania w izolowanym środowisku QA, przetestuj nowe zapisy i sprawdź działanie wydania powrotnego na tych wierszach. Zachowaj identyfikator pomyślnego przebiegu oraz commit testowy. Zobacz [wymagania dotyczące dowodów wydania](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/README.md#check-three-issued-releases-offline).

## Użycie programowe i granice odpowiedzialności {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` to warstwa operacyjna wielokrotnego użytku dla CLI. Odpowiada za zamykanie połączeń i zwraca informacje o integralności. Bezpośrednie mechanizmy uruchamiające udostępniają operacje `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` oraz `adoptChecksums`. Funkcja `createMigrationRunnerWithPlugins` dodaje hooki cyklu życia bez zmiany silnika wykonawczego. Użyj `migrationSqlClient(db)` do parametryzowanych zapytań SQL na bieżącym połączeniu mechanizmu uruchamiającego. Funkcja `loadMigrationFiles(directory)` współdzieli mechanizm ładowania plików Node z CLI zgodności i zachowuje jawnie wyeksportowane sumy kontrolne. Funkcja `migrationLockKey(databaseName)` odtwarza historyczny identyfikator blokady tego CLI na potrzeby hooków startowych; zachowaj ten sam identyfikator we wszystkich punktach wejścia.

Kysera pozostaje pakietem możliwym do niezależnej instalacji i odpowiada za mechanizmy persystencji. Titan dodaje DI, cykl życia połączeń oraz niejawny kontekst transakcji. Omnitron dodaje domyślne ustawienia operacyjne, polecenia oraz diagnostykę. Aplikacje odpowiadają za zmiany schematu i domenowe transformacje danych. Console pobiera wyniki RPC; nie ma własnego silnika migracji i nigdy nie posiada poświadczeń bazy danych.

Informacje o odzyskiwaniu i dostarczaniu powiadomień znajdziesz w dokumencie [Diagnostyka operacyjna](diagnostics.md).
