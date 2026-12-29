---
sidebar_position: 3
id: "pl/titan/configuration/validation"
slug: "/pl/docs/titan/configuration/validation"
title: "Walidacja konfiguracji"
description: "Konfiguracja weryfikowana schematem — awaria przy starcie zamiast o 3 w nocy."
locale: "pl"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Walidacja konfiguracji {#configuration-validation}

Typowany schemat konfiguracji to najtańszy sposób na poprawę niezawodności. Błędna konfiguracja powoduje awarię przy starcie zamiast błędu w czasie działania po wielu godzinach.

## Definiowanie schematu {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) na zagnieżdżonym obiekcie pomija wewnętrzne wartości domyślne"}

W Zod 4 `.default(v)` jest wartością domyślną **wyjścia**: gdy klucza brakuje, `v` jest zwracane bez zmian i bez parsowania. Zatem `z.object({ tier: …default('memory') }).default({})` zwraca `{}` — wewnętrzne wartości domyślne nigdy nie są uruchamiane, a `config.cache.tier` ma wartość `undefined`, mimo że schemat wygląda tak, jakby nie mogło do tego dojść. TypeScript odrzuca taki zapis (wartość domyślna musi spełniać typ wyjściowy) i nie warto tego omijać rzutowaniem.

`.prefault({})` to wartość domyślna **wejścia**: wartość jest parsowana, więc wewnętrzne wartości domyślne zostają zastosowane i otrzymujesz `{ tier: 'memory', ttlMs: 60000 }`. Pełne wypisanie obiektu — `.default({ tier: 'memory', ttlMs: 60_000 })` — również działa, ale wymaga podania każdej wartości domyślnej dwukrotnie.
:::

Podłącz go. **Opcja `validateOnStartup` jest wymagana** — nie ma wartości domyślnej, więc sam schemat nie jest przez nic parsowany, a nieprawidłowa konfiguracja załaduje się po cichu:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Co dzieje się przy starcie {#what-happens-at-boot}

1. Źródła są ładowane i scalane w obiekt kandydującej konfiguracji.
2. Gdy ustawione są zarówno `validateOnStartup: true`, jak i `schema`, `ConfigService.onInit()` waliduje scaloną konfigurację względem schematu (uwaga: `ConfigValidatorService` wywołuje `schema.parse(config)` w celu sprawdzenia poprawności i odrzuca sparsowaną kopię — **nie** zamraża `this.config` i **nie** zapisuje wartości z `.default()` / `.prefault({})` Zoda z powrotem do surowego magazynu `ConfigService`).
3. W razie powodzenia: załadowana konfiguracja jest udostępniana przez `ConfigService` (użyj `config.getTyped(AppConfigSchema)` lub `ConfigModule.forFeature(name, schema)`, aby uzyskać obiekt sparsowany przez Zoda z zastosowanymi wartościami domyślnymi ze schematu).
4. W razie niepowodzenia: `ConfigService.onInit()` rzuca `Errors.badRequest('Configuration validation failed', { errors })`, co objawia się jako `TitanError` z kodem `BAD_REQUEST`. Nie ma klasy `ConfigValidationError`.

Każde nieprawidłowe pole trafia do `details.errors` — jeden wpis na każdy problem Zoda:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` to ścieżka problemu Zoda połączona znakiem `.`, więc zagnieżdżone pole przyjmuje postać `database.url`. Wykorzystaj to do szybkiego wykrywania błędów (fail fast) w CI: konfiguracja, która nie przechodzi walidacji lokalnie, nie przejdzie jej również na produkcji.

Działa to tylko wtedy, gdy ustawione są zarówno `validateOnStartup`, jak i `schema`, jak pokazano powyżej.

## Wartości domyślne {#defaults}

Wartości domyślne na poziomie schematu (`z.number().default(60_000)`) mają zastosowanie przy odczycie przez `config.getTyped(schema, path?)` lub `ConfigModule.forFeature(name, schema)` (sama walidacja startowa nie zapisuje wartości domyślnych Zoda z powrotem dla surowych wywołań `config.get(...)` — przekaż argument awaryjny do `config.get(path, fallback)` lub użyj `ConfigModule.forRoot({ defaults })` dla surowych odczytów). To właściwe miejsce na „rozsądne wartości domyślne dla środowiska deweloperskiego”:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Nie umieszczaj tu produkcyjnych wartości domyślnych — powinny pochodzić z pliku `production.yaml`, aby były jawne.

## Koercja typów {#coercion}

`@omnitron-dev/titan/validation` re-eksportuje standardowego Zoda (`export { z } from 'zod'`) bez niestandardowej nakładki koercji. Zamiast tego `ConfigLoaderService.parseEnvValue()` wstępnie parsuje ciągi znaków ze zmiennych środowiskowych na wartości logiczne (`true` / `false`), liczby całkowite/zmiennoprzecinkowe, `null` oraz tablice/obiekty JSON — dzięki czemu pole `z.number()` lub `z.boolean()` otrzymuje ze źródła `env` już sparsowany typ prosty. Daty **nie** są automatycznie parsowane przez `parseEnvValue()` (pozostają ciągami znaków, chyba że schemat używa `z.coerce.date()`).

## Walidacja poszczególnych sekcji {#per-section-validation}

Możesz zwalidować tylko wycinek konfiguracji bez ładowania całego schematu:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parsuje wartość pod ścieżką `path` (lub całą konfigurację, gdy `path` zostanie pominięte) i rzuca wyjątek, jeśli nie pasuje do schematu.

Przydatne w modułach dynamicznych, których opcje stanowią poddrzewo globalnej konfiguracji.

## Typy brandowane dla bezpieczeństwa {#branded-types-for-safety}

Dla wartości, których nigdy nie powinno się przypadkowo mieszać (np. adresów URL i zwykłych ciągów znaków), użyj metody `.brand` z Zoda:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` i `string` są teraz rozróżnialnymi typami; nie można przekazać zwykłego ciągu znaków tam, gdzie oczekiwany jest `DatabaseUrl`. Wyłapuje to błędy typu „zapomniałem odczytać właściwy klucz konfiguracji” już na poziomie typów.

## Antywzorce {#anti-patterns}

- **`z.unknown()` wszędzie.** Zaprzecza całemu sensowi walidacji. Używaj konkretnych typów; jeśli wartość może mieć jedną z kilku postaci, użyj unii.
- **Walidacja w kodzie zamiast w schemacie.** Sprawdzenie w czasie działania w `onInit` jest w porządku dla niezmienników wynikających ze stanu (np. schemat bazy danych odpowiada mojemu kodowi), ale nie dla struktury konfiguracji — od tego jest schemat.
- **Opcjonalność lub wartość domyślna dla wartości produkcyjnych.** Wartości domyślnych używaj jako udogodnienia podczas programowania. Wartości produkcyjne powinny być wymagane, aby brak którejkolwiek z nich przerywał uruchomienie.
