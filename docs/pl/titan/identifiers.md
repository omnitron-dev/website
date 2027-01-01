---
sidebar_position: 6
id: "pl/titan/identifiers"
slug: "/pl/docs/titan/identifiers"
title: "Identyfikatory"
description: "Po który generator ID sięgnąć i dlaczego domyślny jest uporządkowany czasowo."
locale: "pl"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Identyfikatory {#identifiers}

Pakiet `@omnitron-dev/titan/utils` dostarcza osiem generatorów ID. Różnią się tym,
co gwarantują, a różnice te mają największe znaczenie tam, gdzie ID staje się
kluczem w bazie danych.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — domyślny wybór dla zapisywanych wierszy {#generateuuidv7--the-default-for-stored-rows}

UUIDv7 zgodny z RFC 9562: 48-bitowy znacznik czasu w milisekundach, 4-bitowa wersja,
12-bitowy licznik, 2-bitowy wariant i 62 bity losowości (łącznie 128 bitów). Wynikają
z tego dwie właściwości i obie są warte uwagi.

**Sortuje się według czasu utworzenia jako zwykły tekst.** `01a07bd1-66a7-7c7a-…` —
początkowe znaki szesnastkowe to znacznik czasu, więc porządek leksykograficzny
jest jednocześnie porządkiem chronologicznym. B-drzewo indeksowane po takim kluczu
dopisuje nowe wpisy na jednym końcu, zamiast zapisywać je w losowych stronach —
to różnica między jedną gorącą stroną liścia a pofragmentowanym indeksem. Klucz
główny oparty na UUIDv4 traci tę lokalność bez żadnej korzyści.

**Jest monotoniczny w obrębie procesu.** W tej samej milisekundzie licznik rośnie
(do 4096 na ms). Po przepełnieniu licznika znacznik czasu przesuwa się o jeden
do przodu zamiast się powtarzać — porządek pozostaje więc zachowany nawet przy
serii wywołań szybszej niż tyknięcie zegara.

Zmierzone, nie wywnioskowane: 20 000 kolejnych wywołań wychodzi już posortowanych,
bez duplikatów.

Losowość pochodzi z `node:crypto`, pobierana z 640-bajtowego bufora uzupełnianego
co ~64 ID, więc seria wywołań kosztuje jedno wywołanie systemowe zamiast sześćdziesięciu czterech.

`generateUuid()` to alias dla tej funkcji. Lepiej używać jawnej nazwy — samo
`Uuid` kojarzy się większości osób z wersją v4, a tutaj to właśnie wersja ma
kluczowe znaczenie.

## Pozostałe {#the-rest}

| Funkcja                      | Format                        | Zastosowanie                                                |
| ---------------------------- | ----------------------------- | ----------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 znaki hex (z v7)  | pojedyncze rozwiązywanie DI — również uporządkowane czasowo |
| `generateConnectionId()`     | `conn_` + 16 znaków hex       | połączenie transportowe                                     |
| `generateTraceId()`          | 32 znaki hex                  | identyfikator trace-id dla W3C Trace Context                |
| `generateSpanId()`           | 16 znaków hex                 | identyfikator span-id dla W3C Trace Context                 |
| `generateLockValue()`        | 32 znaki hex                  | wartość zabezpieczająca (fencing) rozproszonej blokady      |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 znaków hex   | wszystko inne, co wymaga czytelnego prefiksu                |

Długości trace i span nie są kwestią stylu: specyfikacja W3C Trace Context
sztywno ustala je na 16 i 8 bajtów, więc wartość o dowolnej innej długości
zostanie odrzucona przez każdego odbiorcę nagłówka.

`generateLockValue()` jest celowo losowy, a nie uporządkowany czasowo. Wartość
blokady porównuje się pod kątem równości przy jej zwalnianiu — chodzi o to, by
nikt nie mógł jej odgadnąć ani odtworzyć, a przewidywalny porządek byłby wręcz
zaproszeniem do próby.

## Wybór generatora {#choosing}

Używaj `generateUuidV7()` dla wszystkiego, co trafia do tabeli. Dla obiektów
żyjących w pamięci lub w liniach logów, gdzie czytającemu człowiekowi pomaga
informacja o rodzaju obiektu, używaj prefiksowanego ID szesnastkowego. Funkcji
pomocniczych dla trace i span używaj wyłącznie na potrzeby tego protokołu.

Jeśli potrzebujesz bezpiecznych dla URL identyfikatorów krótszych niż UUID —
np. do linku udostępniania lub publicznego uchwytu — zajrzyj do
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 znaków w base36 zamiast 36 w
UUID, bez myślników do eskejpowania czy gubienia przy podwójnym kliknięciu.

Rezygnujesz wtedy z uporządkowania i warto dokładnie wiedzieć dlaczego. Cuid
FAKTYCZNIE zawiera znacznik czasu w base36 — ale za losową literą na początku,
przez co kolejne ID nie sortują się chronologicznie. Zmierzone: 5 000 wywołań
z rzędu wychodzi nieposortowanych, podczas gdy 20 000 UUIDv7 wychodzi już
posortowanych.

Tracisz też *format*: kolumnę typu `uuid` w Postgresie oraz wszystkie narzędzia,
które rozpoznają tę postać.

Podsumowując: cuid tam, gdzie ID jest czytane lub przepisywane przez człowieka,
a `generateUuidV7()` tam, gdzie pełni rolę klucza.
