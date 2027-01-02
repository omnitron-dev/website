---
sidebar_position: 3
id: "pl/utilities/cuid"
slug: "/pl/docs/utilities/cuid"
title: "Identyfikatory cuid"
description: "Odporne na kolizje, bezpieczne w adresach URL unikalne identyfikatory dla systemów rozproszonych."
locale: "pl"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Szybki, odporny na kolizje generator unikalnych identyfikatorów. Bezpieczne dla
adresów URL, nieprzejrzyste i nieposortowane — odpowiednie dla systemów
rozproszonych, w których wymagane jest generowanie ID bez koordynacji.

Zweryfikowano względem `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — generuje identyfikator (domyślnie 16 znaków).
- `isCuid(id)` — szybka walidacja poprawności (pierwszy znak `a-z`, reszta `[a-z0-9]`, długość 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — zwraca domknięcie
  generujące identyfikatory o niestandardowej długości, odcisku lub wartości
  początkowej licznika. Jeśli wygenerowane identyfikatory będą walidowane za pomocą
  `isCuid()`, utrzymuj `length` w zakresie `2..32` (wartości powyżej `32` przekraczają
  maksymalną długość akceptowaną przez `isCuid()`).

## Właściwości {#properties}

| Właściwość | Wartość |
| ---------- | ------- |
| Długość | 16 znaków (domyślnie; konfigurowalna przez `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (bezpieczny dla URL, niewrażliwy na wielkość liter) |
| Zależność od czasu | Tak — `Date.now()` + licznik na proces zasilają skrót, ale wynikiem jest skrót SHA3-512, **a nie** dosłowny prefiks czasowy |
| Odporność na kolizje | Skrót z czasu + soli dla każdego wywołania + licznika monotonicznego + odcisku procesu |
| Przewidywalność | Nie — wynik skrótu z solą |
| Wydajność | ~3M ID/s na nowoczesnych procesorach |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Pierwszy znak to losowa litera `a–z`; pozostała część to zakodowany w base36
skrót SHA3-512 ze znacznika czasu, soli dla wywołania, licznika monotonicznego
oraz odcisku procesu. Nie ma tu **żadnego** dosłownego podciągu czasu ani
licznika, który można by wyodrębnić — identyfikatory są całkowicie nieposortowane.

## Kiedy używać cuid {#when-to-use-cuid}

- **Rozproszone klucze główne** — generowanie po stronie klienta i wysyłka na
  serwer bez dodatkowych zapytań koordynacyjnych.
- **Publiczne identyfikatory** — wystarczająco krótkie do adresów URL i
  wystarczająco nieprzejrzyste, by nie ujawniać kolejności ani skali danych.
- **Nieprzejrzyste identyfikatory bez koordynacji** — generowanie w dowolnym
  miejscu bez centralnego alokatora i bez ujawniania liczby wierszy czy kolejności
  wstawiania.

## Kiedy NIE używać cuid {#when-not-to-use-cuid}

- **Losowość kryptograficzna** — cuid jest odporny na kolizje, ale nie jest
  losowy kryptograficznie. Do tokenów sesji / kluczy API używaj
  `crypto.randomBytes`.
- **Klucze sortowalne leksykograficznie po czasie** — wynik to skrót z solą,
  a nie sortowalny prefiks czasowy. Sortowanie po cuid **nie** daje kolejności
  chronologicznej. Jeśli tego potrzebujesz, użyj schematu snowflake/ULID.
- **Identyfikatory numeryczne** — cuid jest ciągiem znaków. Jeśli potrzebujesz
  całkowitoliczbowych kluczy głównych, użyj schematu w stylu snowflake.

## Przykłady {#examples}

### Generowanie ID dla encji {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### Identyfikatory żądań {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Klucze idempotencji {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Klient generuje klucz i przy błędzie sieci ponawia żądanie z tym samym
kluczem — serwer przeprowadza deduplikację.

### Domyślna wartość w bazie danych {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` nie zależy od `@omnitron-dev/cuid` — jego
wbudowanym pomocnikiem ID w bazie danych jest PostgreSQL `UUID_V7_DEFAULT`
(`uuid_v7()`) w parze z `generateUuidV7()` z `@omnitron-dev/titan/utils`.
Generuj wartości `cuid()` jawnie w kodzie aplikacji, gdy potrzebujesz krótkich,
bezpiecznych dla URL identyfikatorów tekstowych.

## Wydajność {#performance}

| Scenariusz | Przepustowość |
| ---------- | ------------- |
| Jednowątkowy nowoczesny CPU | ~3M ID/s |
| Wewnątrz gorącej pętli (bez I/O) | ~5M+ ID/s |
| Międzyprocesowo (licznik resetowany na proces) | liniowa, bez rywalizacji o blokady |

Z perspektywy wywołującego generator jest bezstanowy — brak rywalizacji
o blokady między wywołaniami.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — korelacja po stronie klienta oraz
  identyfikatory żądań (wewnętrzny konsument pakietu w wersji `v0.4.51`).
- **Kod aplikacji** — bezpieczne dla URL, łatwe do udostępniania przez ludzi
  identyfikatory (krótsze niż 36-znakowy UUID). Pakiety serwerowe Titan/Omnitron
  używają `generateUuidV7()` z `@omnitron-dev/titan/utils` lub UUID z
  `node:crypto` dla zapisywanych wierszy i wewnętrznych ID, zamiast polegać na
  `@omnitron-dev/cuid`.

## Zobacz także {#see-also}

- [common](./common.md) — pokrewne narzędzie (predykaty, obietnice, …)
- [titan-database](../titan/modules/database.mdx) — klucze główne bazy danych (używa `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatywa kryptograficzna, gdy sama odporność na kolizje nie wystarcza
