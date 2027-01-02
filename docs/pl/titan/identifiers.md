---
sidebar_position: 6
id: "pl/titan/identifiers"
slug: "/pl/docs/titan/identifiers"
title: "Identyfikatory"
description: "Po który generator identyfikatorów sięgnąć i dlaczego domyślny jest uporządkowany czasowo."
locale: "pl"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Identyfikatory {#identifiers}

`@omnitron-dev/titan/utils` dostarcza osiem generatorów identyfikatorów. Różnią się tym, co gwarantują, a różnice te mają największe znaczenie tam, gdzie identyfikator staje się kluczem w bazie danych.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — domyślny wybór dla zapisywanych wierszy {#generateuuidv7--the-default-for-stored-rows}

UUIDv7 zgodny z RFC 9562: 48-bitowy znacznik czasu w milisekundach, 4-bitowa wersja, 12-bitowy licznik, 2-bitowy wariant oraz 62 bity losowości (łącznie 128 bitów). Wynikają z tego dwie właściwości i obie są warte zachowania.

**Sortuje się według czasu utworzenia jako ciąg znaków.** `01a07bd1-66a7-7c7a-…` — początkowe znaki szesnastkowe to znacznik czasu, więc porządek leksykograficzny odpowiada porządkowi chronologicznemu. B-drzewo oparte na takim kluczu dopisuje wpisy po jednej stronie zamiast zapisywać w losowych stronach, co stanowi różnicę między jedną gorącą stroną liścia a rozproszonym indeksem. Klucz główny oparty na UUIDv4 rezygnuje z tej lokalności zupełnie bez powodu.

**Jest monotoniczny w obrębie procesu.** W tej samej milisekundzie licznik rośnie (4096 na ms). Po przepełnieniu licznika znacznik czasu zwiększa się o jeden zamiast się powtórzyć — dzięki czemu kolejność jest zachowana nawet przy serii wywołań szybszej niż zegar.

Zmierzone, nie wywnioskowane: 20 000 kolejnych wywołań zwraca wyniki od razu posortowane, bez duplikatów.

Losowość pochodzi z `node:crypto`, pobierana z 640-bajtowej puli uzupełnianej co ok. 64 identyfikatory, więc seria wywołań kosztuje jedno wywołanie systemowe zamiast sześćdziesięciu czterech.

`generateUuid()` to alias dla tej funkcji. Lepiej używać jawnej nazwy — samo `Uuid` dla większości osób oznacza „v4”, a tutaj najważniejsza jest właśnie wersja.

## Pozostałe {#the-rest}

| Funkcja                     | Postać                         | Przeznaczenie                                              |
| --------------------------- | ------------------------------ | ---------------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 znaki hex (z v7)   | pojedyncze rozwiązanie DI — również uporządkowane czasowo |
| `generateConnectionId()`    | `conn_` + 16 znaków hex        | połączenie transportowe                                    |
| `generateTraceId()`         | 32 znaki hex                   | trace-id w W3C Trace Context                               |
| `generateSpanId()`          | 16 znaków hex                  | span-id w W3C Trace Context                                |
| `generateLockValue()`       | 32 znaki hex                   | wartość zabezpieczająca (fencing) rozproszonej blokady     |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 znaków hex    | wszystko inne, co wymaga czytelnego znacznika              |

Długości identyfikatorów trace i span nie są kwestią stylu: specyfikacja W3C Trace Context ustala je na 16 i 8 bajtów, więc wartość o dowolnej innej długości zostanie odrzucona przez każdego odbiorcę nagłówka.

`generateLockValue()` jest celowo losowy, a nie uporządkowany czasowo. Wartość blokady porównuje się pod kątem równości przy jej zwalnianiu — chodzi o to, by nikt nie mógł jej odgadnąć ani odtworzyć, a porządkowanie byłoby tylko zachętą do takich prób.

## Wybór {#choosing}

Używaj `generateUuidV7()` dla wszystkiego, co trafia do tabeli. Używaj identyfikatora szesnastkowego z prefiksem dla obiektów istniejących w pamięci lub w wierszach logów, gdzie czytający człowiek zyskuje na informacji, jakiego rodzaju jest to obiekt. Pomocników dla trace i span używaj wyłącznie na potrzeby ich protokołu.

Jeśli potrzebujesz identyfikatorów bezpiecznych w adresach URL i krótszych niż UUID — np. do linków udostępniania lub publicznych uchwytów — zobacz [`@omnitron-dev/cuid`](../utilities/cuid.md): 16 znaków base36 wobec 36 w UUID, bez myślników do kodowania czy zgubienia przy podwójnym kliknięciu.

Rezygnujesz tu z porządkowania i warto dokładnie zrozumieć dlaczego. `cuid()` przekazuje `Date.now()` (wraz z solą, licznikiem i odciskiem hosta) do funkcji SHA3-512, po czym zwraca losową literę na początku oraz fragment skrótu zakodowany w base36 — w identyfikatorze nie jest osadzony żaden podciąg znacznika czasu, więc kolejne identyfikatory nie sortują się chronologicznie. Zmierzone: 5 000 wywołań z rzędu zwraca wyniki nieposortowane, podczas gdy 20 000 UUIDv7 wychodzi już posortowanych.

Rezygnujesz też z *formatu*: kolumny typu `uuid` w Postgresie oraz każdego narzędzia rozpoznającego ten kształt.

Podsumowując: cuid tam, gdzie identyfikator czyta lub wpisuje człowiek, a `generateUuidV7()` tam, gdzie pełni rolę klucza.
