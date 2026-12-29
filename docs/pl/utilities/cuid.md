---
sidebar_position: 3
id: "pl/utilities/cuid"
slug: "/pl/docs/utilities/cuid"
title: "Identyfikatory cuid"
description: "Odporne na kolizje, bezpieczne dla adresów URL unikalne identyfikatory dla systemów rozproszonych."
locale: "pl"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Szybki, odporny na kolizje generator unikalnych identyfikatorów. Bezpieczne dla
adresów URL, nieprzejrzyste i nieposortowane — odpowiednie dla systemów rozproszonych,
w których wymagane jest generowanie identyfikatorów bez koordynacji.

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
- `isCuid(id)` — szybkie sprawdzenie poprawności (pierwszy znak `a-z`, reszta `[a-z0-9]`, długość 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — zwraca domknięcie
  generujące identyfikatory o niestandardowej długości, odcisku palca (fingerprint) lub
  wartości początkowej licznika. Zachowaj `length` w zakresie `2..32`, jeśli wygenerowane
  identyfikatory będą walidowane za pomocą `isCuid()` (wartości powyżej `32` przekraczają
  maksymalną długość obsługiwaną przez `isCuid()`).

## Właściwości {#properties}

| Właściwość | Wartość |
| ---------- | ------- |
| Długość | 16 znaków (domyślnie; konfigurowalna przez `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (bezpieczny dla URL, bez rozróżniania wielkości liter) |
| Ziarno czasowe | Tak — `Date.now()` oraz licznik dla procesu zasilają funkcję skrótu, ale wynik to skrót SHA3-512, **a nie** dosłowny prefiks czasowy |
| Odporność na kolizje | Skrót czasu + sól dla wywołania + licznik monotoniczny + odcisk palca procesu |
| Przewidywalność | Nie — wynik solonego skrótu |
| Szybkość | ~3M identyfikatorów/s na współczesnych procesorach |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Pierwszy znak to losowa litera z zakresu `a–z`; pozostała część to zakodowany w base36
skrót SHA3-512 ze znacznika czasu, soli dla wywołania, licznika monotonicznego oraz
odcisku palca procesu. Nie ma tu **żadnego** dosłownego podciągu czasu ani licznika, który
można by wyodrębnić — identyfikatory są całkowicie nieposortowane.

## Kiedy używać cuid {#when-to-use-cuid}

- **Rozproszone klucze główne** — generuj po stronie klienta, wysyłaj na serwer,
  bez narzutu komunikacyjnego na koordynację.
- **Publiczne identyfikatory** — wystarczająco krótkie do użycia w adresach URL
  i wystarczająco nieprzejrzyste, aby nie ujawniać kolejności ani skali danych.
- **Nieprzejrzyste identyfikatory bez koordynacji** — generuj w dowolnym miejscu
  bez centralnego alokatora i bez ujawniania liczby wierszy czy kolejności wstawiania.

## Kiedy NIE używać cuid {#when-not-to-use-cuid}

- **Losowość kryptograficzna** — cuid jest odporny na kolizje, ale nie jest
  losowy kryptograficznie. Do tokenów sesji lub kluczy API użyj `crypto.randomBytes`.
- **Klucze sortowalne leksykograficznie po czasie** — wynik to solony skrót,
  a nie sortowalny prefiks czasowy. Sortowanie po cuid **nie** daje kolejności
  chronologicznej. Jeśli jej potrzebujesz, użyj schematu snowflake lub ULID.
- **Identyfikatory numeryczne** — cuid jest ciągiem znaków. Jeśli potrzebujesz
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

Klient generuje klucz i ponawia próbę przy błędzie sieciowym, używając tego samego
klucza — serwer wykonuje deduplikację.

### Wartość domyślna w bazie danych {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Większość repozytoriów ustawia cuid jako domyślną wartość kolumn ID; niemal nigdy
nie musisz generować ich ręcznie przy operacjach wstawiania.

## Wydajność {#performance}

| Scenariusz | Przepustowość |
| ---------- | ------------- |
| Pojedynczy wątek współczesnego CPU | ~3M identyfikatorów/s |
| W gorącej pętli (bez I/O) | ~5M+ identyfikatorów/s |
| Między procesami (reset licznika dla procesu) | liniowa, bez rywalizacji o zasoby |

Generator jest bezstanowy z perspektywy wywołującego — brak rywalizacji
o blokady między wywołaniami.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

- **`titan-database`** — wartość domyślna dla kluczy głównych w repozytoriach.
- **Omnitron** — wewnętrzne identyfikatory żądań, procesów i uruchomień.
- **`titan-pm`** — identyfikatory puli workerów.
- **`titan-events`** — identyfikatory wiadomości.

## Zobacz też {#see-also}

- [common](./common.md) — pokrewny pakiet narzędziowy (predykaty, obietnice, …)
- [titan-database](../titan/modules/database.mdx) — główne zastosowanie cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  kryptograficzna alternatywa, gdy sama odporność na kolizje nie wystarcza
