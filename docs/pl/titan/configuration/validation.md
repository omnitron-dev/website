---
sidebar_position: 3
id: "pl/titan/configuration/validation"
slug: "/pl/docs/titan/configuration/validation"
title: "Walidacja konfiguracji"
description: "Konfiguracja sprawdzana schematem — błąd przy starcie, nie o 3 w nocy."
locale: "pl"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Walidacja konfiguracji {#configuration-validation}

Typowany schemat dla Twojej konfiguracji to najtańszy sposób na zwiększenie niezawodności. Błędna konfiguracja kończy się nieudanym uruchomieniem aplikacji zamiast awarią w czasie działania kilka godzin później.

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

W zod 4 `.default(v)` jest wartością domyślną **wyjścia**: gdy klucz jest nieobecny, `v` jest zwracane tak jak jest, bez parsowania. Zatem `z.object({ tier: …default('memory') }).default({})` zwraca `{}` — wewnętrzne wartości domyślne nigdy się nie wykonują, a `config.cache.tier` ma wartość `undefined`, mimo że schemat sprawia wrażenie, jakby nie mogło tak być. TypeScript to odrzuca (wartość domyślna musi spełniać typ wyjściowy), czego nie warto obchodzić rzutowaniem typów.

`.prefault({})` jest wartością domyślną **wejścia**: wartość jest parsowana, więc wewnętrzne wartości domyślne mają zastosowanie i otrzymujesz `{ tier: 'memory', ttlMs: 60000 }`. Rozpisanie obiektu w całości — `.default({ tier: 'memory', ttlMs: 60_000 })` — również działa, kosztem dwukrotnego zapisania każdej wartości domyślnej.
:::

Podłącz go. **`validateOnStartup` jest wymagane** — nie ma wartości domyślnej, więc sam schemat nie jest przez nic parsowany, a nieprawidłowa konfiguracja ładuje się po cichu:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Co dzieje się przy starcie {#what-happens-at-boot}

1. Źródła ładują się i łączą w obiekt konfiguracji kandydata.
2. Gdy ustawione są zarówno `validateOnStartup: true`, jak i `schema`, `ConfigService.onInit()` waliduje połączoną konfigurację względem schematu (uwaga: `ConfigValidatorService` wywołuje `schema.parse(config)` w celu sprawdzenia poprawności i odrzuca sparsowaną kopię — **nie** zamraża `this.config` oraz **nie** zapisuje wartości Zod `.default()` / `.prefault({})` z powrotem do surowego magazynu `ConfigService`).
3. W przypadku powodzenia: załadowana konfiguracja jest udostępniana przez `ConfigService` (użyj `config.getTyped(AppConfigSchema)` lub `ConfigModule.forFeature(name, schema)`, aby uzyskać obiekt sparsowany przez Zod z zastosowanymi wartościami domyślnymi schematu).
4. W przypadku niepowodzenia: `ConfigService.onInit()` rzuca `Errors.badRequest('Configuration validation failed', { errors })`, co objawia się jako `TitanError` z kodem `BAD_REQUEST`. Nie ma klasy `ConfigValidationError`.

Każde nieprawidłowe pole jest zawarte w `details.errors`, po jednym wpisie na każdy problem Zod:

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

`path` to ścieżka problemu Zod połączona znakiem `.`, więc zagnieżdżone pole ma postać `database.url`. Wykorzystaj to do szybkiego przerywania w CI: konfiguracja, która nie przechodzi walidacji lokalnie, nie przejdzie jej również na produkcji.

Działa to wyłącznie wtedy, gdy ustawione są zarówno `validateOnStartup`, jak i `schema`, jak pokazano powyżej.

## Wartości domyślne {#defaults}

Wartości domyślne na poziomie schematu (`z.number().default(60_000)`) działają podczas odczytu przez `config.getTyped(schema, path?)` lub `ConfigModule.forFeature(name, schema)` (sama walidacja startowa nie zapisuje wartości domyślnych Zod z powrotem do surowych odczytów `config.get(...)` — przekaż argument awaryjny do `config.get(path, fallback)`, użyj `ConfigModule.forRoot({ defaults })`, gdy `sources` jest pominięte, albo umieść `{ type: 'object', data: { ... } }` jako pierwszy wpis przy jawnym podawaniu `sources`). To właściwe miejsce na „rozsądne wartości domyślne dla środowiska deweloperskiego”:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Nie umieszczaj tutaj produkcyjnych wartości domyślnych — powinny pochodzić z `production.yaml`, aby były jawne.

## Konwersja typów {#coercion}

`@omnitron-dev/titan/validation` reeksportuje standardowy Zod (`export { z } from 'zod'`) bez niestandardowego wrappera konwersji typów. Zamiast tego `ConfigLoaderService.parseEnvValue()` wstępnie parsuje ciągi znaków ze zmiennych środowiskowych na wartości logiczne (`true` / `false`), liczby całkowite/zmiennoprzecinkowe, `null` oraz tablice/obiekty JSON — dzięki czemu pole `z.number()` lub `z.boolean()` otrzymuje sparsowany typ prosty ze źródła `env`. Daty **nie** są automatycznie parsowane przez `parseEnvValue()` (pozostają ciągami znaków, chyba że Twój schemat używa `z.coerce.date()`).

## Walidacja poszczególnych sekcji {#per-section-validation}

Możesz zwalidować tylko wycinek konfiguracji bez ładowania całego schematu:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parsuje wartość pod ścieżką `path` (lub całą konfigurację, gdy `path` jest pominięte) i rzuca wyjątek, jeśli nie pasuje.

Jest to przydatne w modułach dynamicznych, których opcje stanowią poddrzewo konfiguracji globalnej.

## Typy markowane dla bezpieczeństwa {#branded-types-for-safety}

Dla wartości, które nigdy nie powinny przypadkowo zamieniać się miejscami (np. adresy URL i zwykłe ciągi znaków), użyj `.brand` z Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` i `string` są teraz rozłącznymi typami; nie możesz przekazać zwykłego ciągu znaków tam, gdzie oczekiwany jest `DatabaseUrl`. Pozwala to wyłapać błędy typu „zapomniałem odczytać właściwy klucz konfiguracji” już na poziomie typów.

## Antywzorce {#anti-patterns}

- **`z.unknown()` wszędzie.** Zaprzecza to całemu sensowi. Używaj konkretnych typów; jeśli wartość może przyjmować jeden z kilku kształtów, użyj unii.
- **Walidacja w kodzie zamiast w schemacie.** Sprawdzenie w czasie wykonania w `onInit` jest w porządku dla niezmienników zależnych od stanu (schemat bazy danych zgadza się z kodem), ale nie dla kształtu konfiguracji — od tego jest schemat.
- **Wartości opcjonalne vs domyślne dla konfiguracji produkcyjnej.** Używaj wartości domyślnych dla wygody podczas prac deweloperskich. Wartości produkcyjne powinny być wymagane, aby brak którejkolwiek z nich powodował błąd przy starcie.
