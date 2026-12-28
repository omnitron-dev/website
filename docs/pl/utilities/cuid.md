---
sidebar_position: 3
id: "pl/utilities/cuid"
slug: "/pl/docs/utilities/cuid"
title: "Generator identyfikatorów cuid"
description: "Odporne na kolizje, bezpieczne dla adresów URL unikalne identyfikatory dla systemów rozproszonych."
locale: "pl"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Szybki, odporny na kolizje generator unikalnych identyfikatorów. Bezpieczny dla adresów URL, nieprzejrzysty i nieposortowany, odpowiedni dla systemów rozproszonych wymagających generowania identyfikatorów bez koordynacji.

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
- `isCuid(id)` — szybkie sprawdzenie poprawności (pierwszy znak `a-z`, reszta `[a-z0-9]`, długość 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — zwraca domknięcie generujące identyfikatory o niestandardowej długości, odcisku procesu lub początkowej wartości licznika.

## Właściwości {#properties}

| Właściwość | Wartość |
| ---------- | ------- |
| Długość | 16 znaków (domyślnie; konfigurowalna przez `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (bezpieczny dla adresów URL, bez rozróżniania wielkości liter) |
| Ziarno czasowe | Tak — `Date.now()` oraz licznik per proces zasilają funkcję skrótu, ale wynik jest skrótem SHA3-512, a **nie** dosłownym prefiksem czasu |
| Odporność na kolizje | Skrót czasu + sól per wywołanie + licznik monotoniczny + odcisk procesu |
| Przewidywalność | Nie — wynik solonego skrótu |
| Szybkość | ~3 mln ID/s na współczesnych procesorach |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Pierwszy znak to losowa litera z zakresu `a–z`; reszta to zapisany w systemie base36 skrót SHA3-512 ze znacznika czasu, soli per wywołanie, licznika monotonicznego oraz odcisku procesu. W identyfikatorze **nie ma** żadnego dosłownego podciągu czasu ani licznika, który można by odczytać — identyfikatory są całkowicie nieposortowane.

## Kiedy używać cuid {#when-to-use-cuid}

- **Rozproszone klucze główne** — generuj po stronie klienta, wyślij na serwer, bez dodatkowej komunikacji w celu koordynacji.
- **Publiczne identyfikatory** — wystarczająco krótkie do adresów URL i wystarczająco nieprzejrzyste, aby nie ujawniać informacji o kolejności czy skali danych.
- **Nieprzejrzyste identyfikatory bez koordynacji** — generuj w dowolnym miejscu bez centralnego alokatora i bez ujawniania liczby wierszy czy kolejności wstawiania.

## Kiedy NIE używać cuid {#when-not-to-use-cuid}

- **Losowość kryptograficzna** — cuid jest odporny na kolizje, ale nie jest kryptograficznie losowy. Do tokenów sesji i kluczy API użyj `crypto.randomBytes`.
- **Klucze sortowalne leksykograficznie po czasie** — wynik jest solonym skrótem, a nie sortowalnym prefiksem czasu. Sortowanie po cuid **nie** daje porządku chronologicznego. Jeśli tego potrzebujesz, użyj schematu snowflake lub ULID.
- **Identyfikatory numeryczne** — cuid to ciąg znaków. Jeśli potrzebujesz całkowitoliczbowych kluczy głównych, użyj schematu w stylu snowflake.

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

### Klucze idempotencji {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Klient generuje klucz i w razie błędu sieciowego ponawia żądanie z tym samym kluczem — serwer wykonuje deduplikację.

### Domyślna wartość w bazie danych {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Większość repozytoriów domyślnie ustawia kolumny ID na cuid; przy operacjach wstawiania prawie nigdy nie trzeba generować ich ręcznie.

## Wydajność {#performance}

| Scenariusz | Przepustowość |
| ---------- | ------------- |
| Jednowątkowo na współczesnym CPU | ~3 mln ID/s |
| W gorącej pętli (bez I/O) | ~5+ mln ID/s |
| Międzyprocesowo (resetowanie licznika na proces) | skalowanie liniowe, brak rywalizacji |

Z punktu widzenia wywołującego generator jest bezstanowy — brak blokad i rywalizacji między wywołaniami.

## Zastosowanie w stosie technologicznym {#where-its-used-in-the-stack}

- **`titan-database`** — domyślna wartość dla kluczy głównych repozytoriów.
- **Omnitron** — wewnętrzne identyfikatory żądań, identyfikatory procesów, identyfikatory uruchomień.
- **`titan-pm`** — identyfikatory pul workerów.
- **`titan-events`** — identyfikatory wiadomości.

## Zobacz także {#see-also}

- [common](./common.md) — pokrewne narzędzie (predykaty, obietnice, …)
- [titan-database](../titan/modules/database.mdx) — główne zastosowanie cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — kryptograficzna alternatywa, gdy sama odporność na kolizje nie wystarcza
