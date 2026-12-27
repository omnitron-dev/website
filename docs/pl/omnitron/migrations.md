---
id: "pl/omnitron/migrations"
slug: "/pl/docs/omnitron/migrations"
title: "Migracje baz danych"
description: "Definiuj, sprawdzaj i wykonuj migracje baz danych za pomocą wspólnego API i CLI platformy Omnitron."
locale: "pl"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# Migracje baz danych {#database-migrations}

Używaj `@omnitron-dev/omnitron/migration` do definiowania, wykonywania i
sprawdzania migracji. Polecenie `omnitron migrate` korzysta z tego samego API.
Aplikacje nie potrzebują osobnej zależności Kysera ani drugiego narzędzia CLI do
migracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zainstaluj Omnitron oraz sterownik używany przez Twoją aplikację. Ten przykład
dla PostgreSQL pożycza pulę połączeń przez wąski adapter; nie inicjalizuje Titan
DI ani nie uruchamia demona.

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

Opcja `--config path/to/config.ts` wybiera inną konfigurację. Domyślną komendą
jest `status`; inspekcja nigdy nie aplikuje migracji. Opcja `--daemon` jawnie
wybiera rejestr i bazę danych demona. Nie można jej łączyć z `--config`.
Opcja `--to NAME` aplikuje prefiks włącznie ze wskazaną migracją; `--steps N`
jest prawidłowe wyłącznie dla `down`. Nieprawidłowe lub sprzeczne argumenty
kończą się błędem jeszcze przed otwarciem połączenia z bazą danych.

Polecenie `verify` kończy działanie z kodem 2 w przypadku zmienionych definicji,
brakujących plików **lub nieznanych sum kontrolnych**. Pomyślna operacja kończy
się kodem 0; pozostałe błędy zwracają niezerowy kod wyjścia oraz zawierają
przyczynę i wskazówki dotyczące naprawy. Wyjście JSON stosuje standardowy
kontrakt Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Bezpośrednie zapisy migracji z poziomu CLI wymagają samodzielnych uprawnień cyklu
życia. Na zarejestrowanym kontrolerze użyj [planu schematu backendu](./cli.md#backend-replacement)
do zmian schematu demona. W samodzielnym ekosystemie udostępniającym skrypty
migracji pakietów polecenie `omnitron infra migrate --dry-run` wyświetla
rozwiązane pakiety w kolejności zależności.

## Gwarancje i ograniczenia {#guarantees-and-limits}

| Mechanizm | Zachowanie |
| --- | --- |
| Wykonywanie | Kysera utrzymuje jeden silnik, obejmujący CLI oraz API zgodności Titan |
| Blokowanie w PostgreSQL | Jedno przypięte połączenie utrzymuje blokadę doradczą (advisory lock) i wykonuje migracje; pula z jednym połączeniem działa |
| Domyślna atomowość | Treść każdej migracji, wiersz historii oraz suma kontrolna są zatwierdzane razem |
| Atomowość partii | `transactionMode: 'batch'` zatwierdza całą operację razem; wymaga transakcji i zatrzymywania w razie błędów |
| Inspekcja | `status`, `inspect` oraz uruchomienia próbne (`dry run`) nie tworzą tabel ani nie przejmują historii |
| Integralność | Definicje SQL mają skróty zawartości; dowolne wywołania zwrotne muszą zapewniać stabilne pole `checksum` |
| Wycofywanie | Brakujące definicje lub brakujące procedury obsługi `down` odrzucają cały plan przed jakimkolwiek wycofaniem |
| Ponawianie | Brak ślepego ponawiania po niejednoznacznym błędzie połączenia; najpierw sprawdź trwałą historię |
| Czyszczenie | Polecenia zamykają własne połączenia oraz zachowują zarówno błędy operacji, jak i czyszczenia |

Nowe wykonania migracji dla PostgreSQL demona oraz lokalnego SQLite zapisują
sumy kontrolne za pośrednictwem tego samego silnika. Starsze proceduralne
definicje demona zawierają zadeklarowane skróty źródłowe SHA-256, sprawdzane w CI
względem swoich niezmiennych plików źródłowych; transpilacja ani ścieżki
instalacji ich nie zmieniają. Nowe definicje SQL używają `defineSqlMigration`,
aby wyliczać skrót bezpośrednio z kodu SQL.

Świeża baza danych musi przejść polecenie `omnitron --json migrate up --daemon`,
a następnie `omnitron --json migrate verify --daemon`. Starsze wiersze dziennika
bez sum kontrolnych pozostają w stanie `unverified`: ani inspekcja, ani kolejne
`up` nie tworzą historycznej integralności ani nie zastępują zapisanych czasów
wykonania. Dodanie deklaracji sumy kontrolnej nie przepisuje istniejących treści
migracji ani historii. Aktualizacja demona zawierająca te deklaracje wymaga
guardiana obsługującego [weryfikowanego przejścia metadanych](./backend-handoff.md#checksum-metadata-on-existing-migrations).
Kandydackie CLI zgłasza starszego guardiana przed zmianą stanu cyklu życia; jest
to niezależne od aplikowania migracji schematu czy przejmowania historycznych
skrótów.

PostgreSQL i SQLite obsługują transakcyjne zmiany schematu. DDL w MySQL może
zatwierdzać się niejawnie, dlatego tryb partii (`batch`) odrzuca MySQL. SQLite
nie ma międzyprocesowej blokady doradczej: równoległe zapisy mogą zakończyć się
błędem zajętości (`busy`). Serializuj wdrożenia i obsługuj ten błąd jawnie.
Proces będący właścicielem puli sterownika musi obserwować jej asynchroniczne
zdarzenia błędów, a także odrzucone obietnice zapytań.

Tryb partii przyjmuje główny uchwyt bazy danych, a nie transakcję będącą
własnością wywołującego. Haki zakończenia wtyczek uruchamiają się po
zatwierdzeniu partii. `MigrationHookError.applied` oznacza, że zmiana w bazie
danych została zatwierdzona mimo błędu obserwatora: nie uruchamiaj ponownie treści
migracji, aby naprawić obserwator.

## Przejmowanie istniejącej aplikacji {#adopt-an-existing-application}

Zachowaj wdrożony dziennik, nazwy wersji, kodowanie sum kontrolnych oraz
tożsamość blokady. Nie twórz drugiego dziennika ani nie wnioskuj wykonania na
podstawie istnienia tabel.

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

Tekstowe tożsamości blokad używają funkcji PostgreSQL `hashtext`, zgodnej z
aplikacjami, które wcześniej używały `pg_advisory_xact_lock(hashtext(...))`.
Zachowaj tę tożsamość bez zmian podczas wdrożenia kroczącego (rolling deployment).
Nowe aplikacje używają sumy kontrolnej wbudowanej w wiersz (inline) oraz
monotonicznej kolumny `execution_order`; istniejące dzienniki muszą jawnie
zadeklarować swój rzeczywisty układ. Adapter odrzuca żądaną kolumnę sortującą,
która nie istnieje. Wyszukiwanie historii w PostgreSQL podąża za `search_path`
połączenia; jawnie podana opcja `schema` przypina dziennik do tego schematu.
Skonfigurowana tabela poboczna sum kontrolnych (sidecar) jest tworzona wyłącznie
podczas zapisów; inspekcja nigdy jej nie tworzy. Niestandardowe metody
`MigrationHistory` obsługują istniejące ograniczenia pamięci masowej bez
ponownej implementacji wykonywania, transakcji czy blokowania.

Wiersz historyczny pozbawiony sumy kontrolnej jest **niezweryfikowany**, a nie
stanowi dowodu niezmienionego źródła. Po przejrzeniu zaaplikowanych artefaktów
użyj jawnych metod runnera `adoptChecksums()` lub `baseline(names)`. Obie
pobierają blokadę migracji; żadna nie nadpisuje istniejącego skrótu.
`baseline` zapisuje wykonanie bez uruchamiania treści migracji, dlatego wymaga
dowodu, że schemat już jest zgodny.

Funkcje `createHardenedRunner` i `runMigrationCli` zachowują poprzedni format
dziennika, blokady oraz sumy kontrolnej kodu źródłowego funkcji z Titan dla
istniejących wdrożeń. Ich zachowanie trust-on-first-use oraz wykrywania dryfu
przy wycofaniu pozostaje polityką zgodności; nowe aplikacje powinny używać
`createMigrationRunner`. Starsze konstruktory błędów są eksportowane jako
`LegacyMigrationLockError` oraz `LegacyMigrationChecksumError`.

## Migracje zarządzane przez stos {#stack-owned-migrations}

Zależność od bazy danych nie uprawnia do zmian schematu. Zadeklaruj jednego
właściciela migracji poprzez alias jego aplikacji; nazwa bazy danych oraz katalog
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
jest eksportowany z `@omnitron-dev/omnitron`. Każdy moduł eksportuje pokazaną
wyżej funkcję `defineMigrationConfig`. Jego adapter historii, kodowanie sum
kontrolnych oraz blokada pozostają niezależne; tablica określa kolejność
wykonania, a nie scalony dziennik.

Pole `config` jest względne wobec zadeklarowanego `cwd` aplikacji. Standardowe
budowanie pakietu musi wyemitować `releaseConfig` wewnątrz skompilowanego
ładunku. Wybrane wydania lokalne oraz zdalne wdrożenia używają dokładnie tego
składnika zweryfikowanego artefaktu. Brakujące, zmienione lub wykraczające poza
zakres składniki odrzucają wykonanie; zaimportowany alias zachowuje pakiet
swojego producenta. Nie ma mechanizmu awaryjnego cofającego się do źródeł w
repozytorium ani innego migratora.

Ten sam znormalizowany plan steruje uruchamianiem lokalnym, zdalnym wdrożeniem
oraz diagnostyką. Przed udostępnieniem zasobów lokalny stos weryfikuje własność,
ścieżki oraz rozwiązane docelowe połączenia. Przed pierwszym połączeniem
migracyjnym każda konfiguracja jest importowana, a jej definicje są rozwiązywane
w odizolowanym procesie potomnym. Fabryki definicji muszą wyłącznie ładować
definicje; `connect()` odpowiada za tworzenie połączenia. Następnie wykonanie
używa `executeMigrationOperation` z własnego SDK aplikacji. Wywołania zwrotne
SQL i połączenia mogą nadal zawieść w czasie wykonywania; wstępna weryfikacja
(preflight) nie dowodzi, że migracja zakończy się sukcesem.

Konfiguracja otrzymuje pełny rozwiązany adres `DATABASE_URL`, włącznie z opcjami
TLS oraz sesji. Ścieżka bazy danych musi odpowiadać zadeklarowanej bazie danych.
Opcje zapytania nie mogą nadpisywać hosta, portu, bazy danych ani poświadczeń z
adresu URL. Sprzeczni właściciele tego samego rozwiązanego celu powodują
odrzucenie planu. Rozwiązywanie zarządzanych sekretów (vault) pozostaje częścią
istniejącego kontraktu środowiska stosu; sekrety nigdy nie są przekazywane jako
argumenty poleceń.

Przygotowanie migracji waliduje `settings.appEnv` względem każdej aplikacji w
stosie przed wybraniem właścicieli migracji. Aplikacje niewykonujące migracji
mogą mieć własne nadpisania środowiska; nieznana nazwa aplikacji nadal powoduje
odrzucenie planu. Każdy wybrany migrator otrzymuje wyłącznie własne rozwiązane
środowisko aplikacji, włącznie z zarządzanymi sekretami, a nie środowisko
innych członków stosu.

Wszystkie żądane programy są przygotowywane przed wykonaniem któregokolwiek z
nich. Nieudana migracja blokuje aktywację kandydackiej aplikacji, a przerwana
migracja nigdy nie jest ponawiana automatycznie. Poprzednio zatwierdzone rejestry
pozostają zatwierdzone: nie ma globalnej transakcji obejmującej wiele rejestrów
ani baz danych. Przed podjęciem decyzji o sposobie wznowienia stosuj zgodne
zmiany schematu, kopie zapasowe oraz `status`/`verify`.

Jawni właściciele migracji na zdalnych stosach muszą zajmować jeden jednoznaczny
węzeł, przetwarzany przed konsumentami. Wielu właścicieli rozproszonych na
różnych węzłach jest odrzucanych przed udostępnieniem zasobów: obecna ścieżka
wdrażania nie ma globalnej bariery migracji. Replikowana aplikacja nie jest po
cichu redukowana do dowolnego właściciela migracji.

### Istniejące skrypty {#existing-scripts}

Opcja `migrate: true` zachowuje konwencjonalny program `src/database/migrate.ts`
→ `dist/database/migrate.js`, z nazwą aplikacji równą nazwie bazy danych.
W przypadku tego zapisu zgodności pominięte lub główne `cwd` zachowuje
`apps/<database>`; inne zadeklarowane `cwd` ma pierwszeństwo. Skrypt otrzymuje
`DATABASE_URL` oraz pola połączenia z prefiksem aplikacji pierwotnego producenta.
Ten starszy kontrakt nie potrafi zachować opcji zapytania URL i odrzuca je
zamiast pomijać ustawienia TLS lub routingu. Pole `migrationDir`, które nigdy nie
kontrolowało wykonania, jest odrzucane z zaleceniem zadeklarowania jawnego
powiązania.

Brak opcji lub wartość `false` oznacza brak migracji. Zdalne węzły nie wnioskują
już uprawnień na podstawie `DATABASE_URL` ani obecności konwencjonalnego skryptu.
Starsze powiązania logiczne opisują lokalną bazę danych każdego węzła; dla
współdzielonej bazy danych użyj jawnego właściciela. Alokacje węzłów
niebędących właścicielami nigdy nie udostępniają ani nie migrują usług swojego
kontrolera.

### Podgląd i diagnostyka {#preview-and-diagnosis}

Dla zarejestrowanego stosu migracje działają za pośrednictwem kontraktu przeglądu
i wykonania `OmnitronProject` w demonie (`reviewStackMigrations`, `migrateStack`,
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
```

Samo wywołanie `omnitron infra migrate --stack <project>/<stack>` bez `--dry-run`,
`--status` albo pary `--review <sha256>` i `--request-id <uuid>` zostaje
odrzucone jeszcze przed otwarciem jakiegokolwiek połączenia z bazą danych.
Ponowne użycie istniejącego `--request-id` nigdy nie odtwarza migracji; zamiast
tego sprawdź jej stan za pomocą `--status <uuid>`. Opcjonalny argument `[app]`
zawęża przegląd lub wykonanie do jednego aliasu aplikacji. `--status` kończy
działanie niezerowym kodem wyjścia zawsze wtedy, gdy pole `state` potwierdzenia
jest inne niż `succeeded`.

Bez `--stack`, w samodzielnym ekosystemie bez zarejestrowanej polityki migracji
stosu, polecenie `omnitron infra migrate [app] [--dry-run]` rozwiązuje pakiety
obszaru roboczego ze skryptem `migrate` i uruchamia `pnpm run migrate` raz na
pakiet w kolejności zależności. Jawna polityka `migrate: false` nigdy nie przechodzi
awaryjnie do skryptów obszaru roboczego.

Diagnostyka stosu w Console i CLI pokazuje właścicieli oraz dostępność programów
bez wykonywania konfiguracji ani otwierania połączenia z bazą danych. Dostęp do
bazy danych, zgodność schematu oraz ukończenie migracji pozostają odrębnymi
dowodami. Workery działające w czasie wykonywania powinny sprawdzać wymagany
schemat poprzez API runnera tylko do odczytu zamiast wykonywać DDL podczas
uruchamiania.

## Sprawdź wydanie powrotne przed pierwszym zapisem {#post-write-recovery}

Załóżmy, że nowe wydanie dodaje kolumnę i zaczyna do niej zapisywać. Poprzednio działająca aplikacja może już nie rozumieć zapisanych wierszy. Przed zaplanowaniem próby przejrzyj trzy wydane wersje.

| Rola | Pytanie |
| --- | --- |
| `incumbent` | Które wydanie obecnie obsługuje ruch? |
| `candidate` | Które pliki migracji dodaje proponowane wydanie? |
| `recovery` | Które wydanie powrotne potrafi zachować tę historię po rozpoczęciu zapisów? |

Serwerowy punkt wejścia `@omnitron-dev/omnitron/recovery-review` odczytuje lokalne źródła Git, manifesty i archiwa. Ten moduł pomocniczy zwraca ścieżki migracji, które należy zbadać w środowisku QA.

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

Podaj `registeredRoot` jako bezwzględny fizyczny katalog konfiguracji, a `apps` jako pełną listę aliasów artefaktów, w tym ładunków statycznych. Każda rola wymaga własnych pól `release`, `manifestSha256`, `storeRoot` oraz `sourceRoot`. Użyj wydanych bajtów manifestu oraz czystej kopii roboczej źródeł o takim samym prefiksie konfiguracyjnym jak projekt zapisany w rejestrze.

Niezgodność może wskazywać na niezarejestrowane pliki, brakujące źródła lub zmienione sumy kontrolne. Zachowaj oryginalne inwentarze i zbadaj rolę, której dotyczy problem. Funkcja `reviewHistoricalMigrationScope` potrafi wyjaśnić historyczną granicę producenta dla obsługiwanego pakera. Nie daje ona jednak uprawnień do wdrożenia.

Ten sam punkt wejścia `@omnitron-dev/omnitron/recovery-review` eksportuje również funkcje pomocnicze do odzyskiwania handlerów i weryfikacji transkryptów używane podczas kwalifikacji offline:

- `prepareHandlerRecovery(request)` oraz `stageHandlerRecoveryInputs(request, staging)` walidują i przygotowują na etapie stagingu dane wejściowe zmian handlerów dla wszystkich trzech ról.
- `reviewHandlerRecovery(request, proof)` sprawdza przygotowany plan odzyskiwania pod kątem przechwyconych dowodów odtwarzania (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` waliduje przypięte dane wejściowe profilu esbuild (`EsbuildProfile`, `EsbuildPins`) w obrębie artefaktów wydania.
- `verifyRecoveryTranscript(input)` weryfikuje zapisany transkrypt odzyskiwania względem oczekiwanych wyników kwalifikacji (`RecoveryQualificationExpected`).

Pomyślny przegląd źródeł wciąż pozostawia otwartą kwestię zgodności danych. Uruchom Pipeline kwalifikacji odzyskiwania w izolowanym środowisku QA, przetestuj nowe zapisy i sprawdź działanie wydania powrotnego na tych wierszach. Zachowaj identyfikator pomyślnego uruchomienia oraz commit sondy. Zobacz [wymagania dotyczące dowodów wydania](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline).

## Przejrzane addytywne migracje PostgreSQL i właściciel danych {#reviewed-additive-postgres-migrations}

Standardowe kontrole wdrożeń `preserve` oraz `seamless` odrzucają dopisywanie nowych pozycji do historii migracji. Aby zastosować przejrzaną addytywną migrację PostgreSQL pomiędzy niezmiennym aktywnym wydaniem **A** (bieżącym), przygotowanym kandydatem **B** oraz odrębnym przygotowanym wydaniem powrotnym **C** (współdzielącym z B historię migracji i pliki statyczne, a jednocześnie zdolnym do obsługi danych zapisanych przez B), użyj `pnpm exec xec migrate-release` wraz z niezależnie zainstalowanym właścicielem danych PostgreSQL po stronie odbiorcy.

### Wymagania wstępne {#reviewed-additive-prerequisites}

- Oddzielne loginy bazodanowe dla aplikacji i migracji z zewnętrzną kontrolą nad wszystkimi procesami zapisującymi.
- Zweryfikowany punkt przywracania oraz magazyn audytowy na kontrolerze.
- Dowody z izolowanych prób QA — zarówno pełnych, jak i przerwanych (w tym z odtwarzania) — wygenerowane przez przejrzaną definicję Pipeline i sprawdzone przed rejestracją.
- Istniejące wdrożenia zachowują swoją bieżącą politykę migracji do momentu jawnej rejestracji; CLI nie może zarejestrować właściciela danych na hoście.

### Przepływ pracy operatora {#reviewed-additive-workflow}

1. **Przygotuj wydanie powrotne z tym samym SDK (gdy to konieczne):** użyj `pnpm exec xec recovery-handlers --dry-run` (a następnie `--review <digest>`), aby przygotować na etapie stagingu przejrzane zamienniki handlerów TypeScript względem commita B w prywatnej referencji Git (`refs/omnitron/recovery/handlers-<review>`), wyeksportuj je za pomocą `xec recovery-export` i wydaj poleceniem `xec recovery-issue`. Niezależnie zweryfikuj historyczne programy migracji wydania bieżącego za pomocą `reviewRegistryCliRelease` z `@omnitron-dev/omnitron/recovery-review`.
2. **Zakwalifikuj zestaw wydań:** polecenie `pnpm exec xec migrate-release plan` zapisuje ręczną definicję Pipeline dla wydań A, B i C oraz commita sondy protokołu 3 (dodaj spójnie `--approval` oraz `--approval-sha256` w `plan`, `enrollment`, `review` i `apply`, gdy używasz delty handlerów).
3. **Wyeksportuj i porównaj dane wejściowe rejestracji:** po pomyślnym zakończeniu Pipeline QA polecenie `pnpm exec xec migrate-release enrollment` eksportuje skrót kwalifikacji oraz odcisk właściciela (`deploymentAuthorized: false`) przed powiązaniem właściciela danych na hoście.
4. **Przejrzyj i zastosuj:** uruchom `pnpm exec xec migrate-release review`, sprawdź zwrócony `digest`, a następnie wykonaj `pnpm exec xec migrate-release apply` z `--review <digest>` oraz świeżym identyfikatorem `--operation-id <uuid>` pisanym małymi literami.

| Dyspozycja | Znaczenie |
| --- | --- |
| `accepted` | Kandydat B przeszedł weryfikację oraz osiągnął stabilną gotowość (`3` kolejne zdrowe okna). |
| `returned` | Wydanie bieżące A wznowiło działanie na oryginalnym zweryfikowanym schemacie albo wydanie powrotne C przeszło weryfikację na rozszerzonym schemacie. |
| `cancelled` | Początkowa bariera zapisujących została odrzucona wraz z dowodem braku zmian. |
| `held` | Nie istnieje żadna udowodniona kolejna akcja; zachowaj rezerwację i zbadaj stan za pomocą `xec migrate-release status --operation-id <uuid>`. |

### API właściciela danych — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` eksportuje po stronie hosta prymitywy właściciela danych PostgreSQL używane przez zarejestrowanych odbiorców (`OmnitronPreservedDataOwner` poprzez prywatne gniazdo Unix `0600` w `$OMNITRON_HOME/migration-owner/owner.sock`):

| Eksport | Odpowiedzialność |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Wiąże zatwierdzony `MigrationContext` (`qualification`, `layout`), UUID operacji, `MigrationDataHost` oraz `PostgresMigrationStore` z lokalnym uwierzytelnionym gniazdem właściciela Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Odgradza role zapisujące PostgreSQL w obrębie baz danych i odczytuje stan bariery |
| `PostgresMigrationStore` / `observePostgresMigration` | Utrwala trwałe potwierdzenia poleceń, weryfikuje partycje miesięczne i obserwuje fizyczny stan schematu/historii |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Wykonuje przejrzane przejścia zachowanych migracji i oblicza kanoniczne skróty przeglądu SHA-256 |
| `reviewRegistryCliRelease` | Weryfikuje historyczne programy migracji wydane przez rejestr względem źródeł, SDK i przypięć pliku blokady (`RegistryCliReleaseRequest`) |

Zobacz [kontrakt zainstalowanego właściciela danych](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md), aby poznać tryby awarii, reguły uzgadniania oraz granice odzyskiwania.

## Użycie programistyczne i granice odpowiedzialności {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` to wielokrotnego użytku warstwa operacyjna CLI. Zarządza ona zamykaniem połączeń i zwraca informacje o integralności. Bezpośrednie moduły uruchomieniowe udostępniają metody `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` oraz `adoptChecksums`. `createMigrationRunnerWithPlugins` dodaje hooki cyklu życia bez zmiany silnika wykonawczego. Użyj `migrationSqlClient(db)` do parametryzowanych zapytań SQL na bieżącym połączeniu modułu uruchomieniowego. `loadMigrationFiles(directory)` współdzieli loader plików Node z CLI zgodności i zachowuje jawnie wyeksportowane sumy kontrolne. `migrationLockKey(databaseName)` odtwarza historyczną tożsamość blokady tego CLI na potrzeby hooków startowych; utrzymuj tę samą tożsamość we wszystkich punktach wejścia.

Kysera pozostaje pakietem możliwym do niezależnej instalacji i odpowiada za mechanizmy persystencji. Titan dodaje DI, cykl życia połączeń oraz kontekst transakcji otoczenia. Omnitron dodaje domyślne ustawienia operacyjne, polecenia i diagnostykę. Aplikacje odpowiadają za zmiany schematu oraz domenowe transformacje danych. Console konsumuje wyniki RPC; nie zawiera silnika migracji i nigdy nie jest właścicielem poświadczeń bazodanowych.

Informacje na temat odzyskiwania oraz dostarczania powiadomień znajdziesz w sekcji [Diagnostyka operacyjna](diagnostics.md).
