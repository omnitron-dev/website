---
sidebar_position: 3
id: "pl/utilities/cuid"
slug: "/pl/docs/utilities/cuid"
title: "Generator identyfikatorów cuid"
description: "Odporne na kolizje, bezpieczne dla adresów URL unikalne identyfikatory dla systemów rozproszonych."
locale: "pl"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Szybki, odporny na kolizje generator unikalnych identyfikatorów. Bezpieczny dla adresów URL,
sortowalny monotonicznie, odpowiedni dla systemów rozproszonych, w których
wymagane jest generowanie identyfikatorów bez koordynacji.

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
  generujące identyfikatory o niestandardowej długości, sygnaturze (fingerprint) lub wartości początkowej licznika.

## Właściwości {#properties}

| Właściwość | Wartość |
| ---------- | ------- |
| Długość | 16 znaków (domyślnie; konfigurowalna przez `createOptimizedCuid`) |
| Alfabet | `[a-z0-9]` (bezpieczny dla URL, bez rozróżniania wielkości liter) |
| Ziarno czasowe | Tak — `Date.now()` oraz licznik dla danego procesu zasilają funkcję skrótu, ale wynik jest skrótem SHA3-512, a **nie** dosłownym prefiksem czasu |
| Odporność na kolizje | Skrót z czasu + soli dla wywołania + licznika monotonicznego + sygnatury procesu |
| Przewidywalność | Nie — wynik to solony skrót |
| Szybkość | ~3 mln ID/s na nowoczesnych procesorach |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Pierwszy znak to losowa litera z zakresu `a–z`; reszta to zakodowany w base36
skrót SHA3-512 z sygnatury czasowej, soli dla danego wywołania, licznika monotonicznego oraz
sygnatury procesu. W wyniku **nie** ma dosłownego podciągu czasu ani licznika, który można by
wyodrębnić — sortowalność jest przybliżona, a nie leksykograficzna.

## Kiedy używać cuid {#when-to-use-cuid}

- **Rozproszone klucze główne** — generuj po stronie klienta, wyślij na
  serwer, bez dodatkowej komunikacji w celu koordynacji.
- **Publiczne identyfikatory** — wystarczająco krótkie do adresów URL i na tyle nieprzejrzyste,
  aby nie ujawniać kolejności ani informacji o skali systemu.
- **Nieprzejrzyste identyfikatory bez koordynacji** — generuj w dowolnym miejscu
  bez centralnego alokatora oraz bez ujawniania liczby wierszy czy
  kolejności wstawiania.

## Kiedy NIE używać cuid {#when-not-to-use-cuid}

- **Losowość kryptograficzna** — cuid jest odporny na kolizje, ale
  nie jest kryptograficznie losowy. Do tokenów sesji i kluczy API
  używaj `crypto.randomBytes`.
- **Klucze sortowalne leksykograficznie według czasu** — wynik jest solonym skrótem,
  a nie sortowalnym prefiksem czasu. Sortowanie po cuid **nie** daje
  porządku chronologicznego. Jeśli tego potrzebujesz, użyj schematu snowflake lub ULID.
- **Identyfikatory numeryczne** — cuid jest ciągiem znaków. Jeśli potrzebujesz całkowitoliczbowych
  kluczy głównych, użyj schematu w stylu snowflake.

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

Klient generuje klucz i ponawia próbę w przypadku błędu sieci, używając tego
samego klucza — serwer przeprowadza deduplikację.

### Wartość domyślna w bazie danych {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Większość repozytoriów domyślnie ustawia kolumny ID na cuid; prawie nigdy nie
generuje się ich ręcznie podczas wstawiania rekordów.

## Wydajność {#performance}

| Scenariusz | Przepustowość |
| ---------- | ------------- |
| Pojedynczy wątek na nowoczesnym CPU | ~3 mln ID/s |
| Wewnątrz gorącej pętli (bez I/O) | ~5 mln+ ID/s |
| Między procesami (resetowanie liczników dla każdego procesu) | liniowa, brak rywalizacji o zasoby |

Generator jest bezstanowy z punktu widzenia wywołującego — brak
rywalizacji o blokady między wywołaniami.

## Gdzie jest używany w stosie {#where-its-used-in-the-stack}

- **`titan-database`** — domyślny generator dla kluczy głównych repozytoriów.
- **Omnitron** — wewnętrzne identyfikatory żądań, identyfikatory procesów, identyfikatory uruchomień.
- **`titan-pm`** — identyfikatory puli workerów.
- **`titan-events`** — identyfikatory wiadomości.

## Zobacz także {#see-also}

- [common](./common.md) — bliźniacze narzędzie (predykaty, obietnice, …)
- [titan-database](../titan/modules/database.mdx) — główne zastosowanie dla cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  kryptograficzna alternatywa, gdy sama odporność na kolizje nie wystarcza
