---
sidebar_position: 3
id: "pl/utilities/cuid"
slug: "/pl/docs/utilities/cuid"
title: "Identyfikatory cuid"
description: "Odporne na kolizje, bezpieczne w adresach URL unikalne identyfikatory dla systemów rozproszonych."
locale: "pl"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Szybki, odporny na kolizje generator unikalnych identyfikatorów. Bezpieczny w adresach URL,
nieprzezroczysty i nieposortowany, odpowiedni dla systemów rozproszonych wymagających
generowania identyfikatorów bez koordynacji.

Zweryfikowano na podstawie `packages/cuid/src/`.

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
- `isCuid(id)` — szybkie sprawdzenie poprawności (pierwszy znak `a-z`, pozostałe `[a-z0-9]`, długość 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — zwraca domknięcie
  generujące identyfikatory o niestandardowej długości, odcisku procesu lub wartości początkowej licznika. Zachowaj `length`
  w zakresie `2..32`, jeśli wygenerowane identyfikatory będą walidowane za pomocą `isCuid()` (wartości
  powyżej `32` przekraczają maksymalną długość akceptowaną przez `isCuid()`).

## Właściwości {#properties}

| Właściwość | Wartość |
| ---------- | ------- |
| Długość | 16 znaków (domyślnie; konfigurowalna przez `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (bezpieczny w URL, bez rozróżniania wielkości liter) |
| Z ziarnem czasu | Tak — `Date.now()` + licznik na proces zasilają funkcję skrótu, ale wynik to skrót SHA3-512, a **nie** dosłowny prefiks czasowy |
| Odporność na kolizje | Skrót czasu + sól dla wywołania + licznik monotoniczny + odcisk procesu |
| Przewidywalność | Nie — solony wynik funkcji skrótu |
| Szybkość | ~3 mln ID/s na nowoczesnych procesorach |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Pierwszy znak to losowa litera z zakresu `a–z`; reszta to zakodowany w systemie base36
skrót SHA3-512 ze znacznika czasu, soli dla wywołania, licznika monotonicznego oraz
odcisku procesu. Nie ma **żadnego** dosłownego podciągu czasu ani licznika, który można by
odczytać z powrotem — identyfikatory są całkowicie nieposortowane.

## Kiedy używać cuid {#when-to-use-cuid}

- **Rozproszone klucze główne** — generuj po stronie klienta, wysyłaj na
  serwer, bez dodatkowej komunikacji w celu koordynacji.
- **Identyfikatory publiczne** — wystarczająco krótkie do adresów URL, wystarczająco nieprzezroczyste,
  by nie ujawniać kolejności ani skali danych.
- **Nieprzezroczyste identyfikatory bez koordynacji** — generuj w dowolnym miejscu
  bez centralnego alokatora i bez ujawniania liczby wierszy ani
  kolejności wstawiania.

## Kiedy NIE używać cuid {#when-not-to-use-cuid}

- **Losowość kryptograficzna** — cuid jest odporny na kolizje, ale
  nie jest kryptograficznie losowy. Do tokenów sesji lub kluczy API
  używaj `crypto.randomBytes`.
- **Klucze sortowalne leksykograficznie po czasie** — wynik jest solonym skrótem,
  a nie sortowalnym prefiksem czasowym. Sortowanie po cuid **nie** daje
  porządku chronologicznego. Jeśli go potrzebujesz, użyj schematu snowflake lub ULID.
- **Identyfikatory liczbowe** — cuid jest ciągiem znaków. Jeśli potrzebujesz
  liczbowych kluczy głównych, użyj schematu w stylu snowflake.

## Przykłady {#examples}

### Generowanie identyfikatorów dla encji {#generate-ids-for-entities}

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

### Klucze idempotentności {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Klient generuje klucz i w razie błędu sieciowego ponawia próbę z użyciem tego samego klucza — serwer wykonuje deduplikację.

### Wartość domyślna w bazie danych {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Większość repozytoriów domyślnie używa cuid dla kolumn identyfikatorów; przy wstawianiu danych niemal nigdy nie trzeba ich generować ręcznie.

## Wydajność {#performance}

| Scenariusz | Przepustowość |
| ---------- | ------------- |
| Pojedynczy wątek nowoczesnego CPU | ~3 mln ID/s |
| W gorącej pętli (bez I/O) | ~5+ mln ID/s |
| Wiele procesów (licznik resetowany na proces) | liniowa, bez rywalizacji o zasoby |

Z perspektywy wywołującego generator jest bezstanowy — brak
rywalizacji o blokady między wywołaniami.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — korelacja po stronie klienta oraz identyfikatory
  żądań (wewnętrzny konsument pakietu w wersji `v0.4.48`).
- **Kod aplikacji** — bezpieczne w URL, łatwe do udostępniania przez użytkowników identyfikatory (krótsze niż 36-znakowy
  UUID). Serwerowe pakiety Titan/Omnitron używają `generateUuidV7()` z
  `@omnitron-dev/titan/utils` lub UUID z `node:crypto` dla przechowywanych wierszy i
  wewnętrznych identyfikatorów zamiast zależności od `@omnitron-dev/cuid`.

## Zobacz także {#see-also}

- [common](./common.md) — pokrewny pakiet narzędziowy (predykaty, promisy, …)
- [titan-database](../titan/modules/database.mdx) — główne zastosowanie cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternatywa kryptograficzna, gdy sama odporność na kolizje nie wystarcza
