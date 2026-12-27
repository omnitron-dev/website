---
sidebar_position: 3
id: "pl/titan/configuration/validation"
slug: "/pl/docs/titan/configuration/validation"
title: "Walidacja konfiguracji"
description: "Konfiguracja sprawdzana schematem — błąd przy starcie, a nie o 3 nad ranem."
locale: "pl"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Walidacja konfiguracji {#configuration-validation}

Typowany schemat konfiguracji to najtańszy sposób na zwiększenie
niezawodności, jaki możesz zastosować. Błędna konfiguracja kończy się
niepowodzeniem przy starcie aplikacji, a nie awarią w trakcie działania
kilka godzin później.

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

W zod 4 `.default(v)` to wartość domyślna **wyjściowa**: gdy klucz nie
występuje, `v` jest zwracane wprost, bez parsowania. Zatem
`z.object({ tier: …default('memory') }).default({})` daje `{}` —
wewnętrzne wartości domyślne nigdy się nie wykonują, a `config.cache.tier`
ma wartość `undefined`, mimo że schemat wygląda tak, jakby nie było to
możliwe. TypeScript to odrzuca (wartość domyślna musi spełniać typ
wyjściowy), czego nie warto omijać rzutowaniem.

`.prefault({})` to wartość domyślna **wejściowa**: wartość jest
parsowana, więc wewnętrzne wartości domyślne są stosowane i otrzymujesz
`{ tier: 'memory', ttlMs: 60000 }`. Wypisanie całego obiektu wprost —
`.default({ tier: 'memory', ttlMs: 60_000 })` — też działa, kosztem
dwukrotnego podania każdej wartości domyślnej.
:::

Podłącz go do konfiguracji. **`validateOnStartup` jest wymagane** — nie
ma wartości domyślnej, więc sam schemat nie jest przez nic parsowany, a
nieprawidłowa konfiguracja ładuje się po cichu:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Co dzieje się przy starcie {#what-happens-at-boot}

1. Źródła są ładowane i scalane w obiekt kandydata konfiguracji.
2. Kandydat jest parsowany względem schematu.
3. W razie powodzenia: typowany wynik jest zamrażany i udostępniany
   przez `ConfigService`.
4. W razie niepowodzenia: `ConfigService.initialize()` rzuca
   `Errors.badRequest('Configuration validation failed', { errors })`,
   co ujawnia się jako `TitanError` z kodem `BAD_REQUEST`. Nie ma klasy
   `ConfigValidationError`.

Każde nieprawidłowe pole trafia do `details.errors`, po jednym wpisie na
każdy problem wykryty przez Zod:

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

`path` to ścieżka problemu Zod połączona znakiem `.`, więc zagnieżdżone
pole ma postać `database.url`. Wykorzystaj to do szybkiego wykrywania
błędów w CI: konfiguracja, która nie przechodzi walidacji lokalnie, nie
przejdzie jej też na produkcji.

Działa to tylko wtedy, gdy ustawione są zarówno `validateOnStartup`, jak
i `schema`, jak powyżej.

## Wartości domyślne {#defaults}

Wartości domyślne na poziomie schematu (`z.number().default(60_000)`)
mają zastosowanie, gdy żadne źródło nie dostarcza danej wartości. To
właściwe miejsce na „rozsądną wartość domyślną dla środowiska
deweloperskiego”:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Nie umieszczaj tu domyślnych wartości produkcyjnych — powinny pochodzić
z `production.yaml`, aby były jawne.

## Koercja typów {#coercion}

`@omnitron-dev/titan/validation` udostępnia Zod z włączoną konwersją
typów dla źródeł ze zmiennych środowiskowych. Pole `z.number()` może
odczytać wartość z ciągu znaków `"3000"` i przekonwertować ją na liczbę.
To samo dotyczy wartości logicznych i dat.

Aby uzyskać bardziej rygorystyczne parsowanie (źródło musi dostarczyć
właściwy typ), użyj `z.number().strict()` itp.

## Walidacja poszczególnych sekcji {#per-section-validation}

Możesz zwalidować tylko wycinek konfiguracji bez ładowania całego
schematu:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parsuje wartość pod ścieżką `path` (lub
całą konfigurację, gdy `path` zostanie pominięte) i rzuca błąd, jeśli
wartość nie pasuje do schematu.

Jest to przydatne w modułach dynamicznych, których opcje stanowią
poddrzewo globalnej konfiguracji.

## Typy markowane (branded types) dla bezpieczeństwa {#branded-types-for-safety}

Dla wartości, które nigdy nie powinny być ze sobą przypadkowo mylone
(np. adresy URL i zwykłe ciągi znaków), użyj `.brand` z Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` i `string` to teraz odrębne typy; nie możesz przekazać
zwykłego ciągu znaków tam, gdzie oczekiwany jest `DatabaseUrl`. Pozwala
to wyłapać błędy typu „zapomniałem odczytać właściwy klucz konfiguracji”
już na poziomie typów.

## Antywzorce {#anti-patterns}

- **`z.unknown()` wszędzie.** Zaprzecza to całemu sensowi walidacji.
  Używaj konkretnych typów; jeśli wartość może mieć jeden z kilku
  kształtów, użyj unii.
- **Walidacja w kodzie zamiast w schemacie.** Sprawdzenie w czasie
  wykonania w `onInit` jest w porządku dla niezmienników wynikających ze
  stanu (np. schemat bazy danych zgadza się z kodem), ale nie dla
  struktury konfiguracji — od tego jest schemat.
- **Wartości opcjonalne zamiast domyślnych dla ustawień produkcyjnych.**
  Wartości domyślnych używaj dla wygody w środowisku deweloperskim.
  Wartości produkcyjne powinny być wymagane, aby brak którejś z nich
  przerywał start aplikacji.
