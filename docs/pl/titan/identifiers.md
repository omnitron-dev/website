---
sidebar_position: 6
id: "pl/titan/identifiers"
slug: "/pl/docs/titan/identifiers"
title: "Identyfikatory"
description: "Po który generator ID sięgnąć i dlaczego domyślny jest uporządkowany czasowo."
locale: "pl"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Identyfikatory {#identifiers}

Pakiet `@omnitron-dev/titan/utils` dostarcza osiem generatorów ID. Różnią się one tym,
co gwarantują, a różnice te mają największe znaczenie tam, gdzie ID staje się kluczem w bazie danych.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — domyślny wybór dla zapisywanych wierszy {#generateuuidv7--the-default-for-stored-rows}

UUIDv7 zgodny z RFC 9562: 48-bitowy znacznik czasu w milisekundach, następnie 12-bitowy licznik, a na końcu
74 bity losowości. Wynikają z tego dwie właściwości i obie warto mieć.

**Sortuje się według czasu utworzenia jako ciąg znaków.** `01a07bd1-66a7-7c7a-…` — początkowe
znaki szesnastkowe to znacznik czasu, więc porządek leksykograficzny jest porządkiem chronologicznym. B-drzewo indeksowane
tym kluczem dopisuje dane z jednej strony zamiast zapisywać w losowych stronach, co stanowi
różnicę między gorącą stroną liścia a rozproszonym indeksem. Klucz główny UUIDv4
rezygnuje z tej lokalności za nic.

**Jest monotoniczny w obrębie procesu.** W tej samej milisekundzie licznik rośnie
(4096 na ms). Po przepełnieniu licznika znacznik czasu przesuwa się o jeden zamiast
się powtarzać — dzięki czemu kolejność jest zachowana nawet przy serii szybszej niż zegar.

Zmierzone, nie wywnioskowane: 20 000 kolejnych wywołań wychodzi już posortowanych, bez
duplikatów.

Losowość pochodzi z `node:crypto`, pobierana z 640-bajtowej puli uzupełnianej
co ok. 64 ID, więc seria płaci kosztem jednego wywołania systemowego zamiast sześćdziesięciu czterech.

`generateUuid()` jest aliasem dla tej funkcji. Preferuj jawną nazwę — samo `Uuid`
większość osób odczytuje jako „v4”, a tu właśnie wersja ma kluczowe znaczenie.

## Pozostałe {#the-rest}

| Funkcja                     | Format                         | Przeznaczenie                         |
| --------------------------- | ------------------------------ | ------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (z v7)         | jedno rozwiązanie DI — również uporządkowane czasowo |
| `generateConnectionId()`    | `conn_` + 16 hex               | połączenie transportowe               |
| `generateTraceId()`         | 32 hex                         | trace-id w W3C Trace Context          |
| `generateSpanId()`          | 16 hex                         | span-id w W3C Trace Context           |
| `generateLockValue()`       | 32 hex                         | wartość odgradzająca (fencing) blokady rozproszonej |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | wszystko inne wymagające czytelnego tagu |

Długości identyfikatorów trace i span nie są kwestią stylu: specyfikacja W3C Trace Context ustala je
na 16 i 8 bajtów, więc wartość o dowolnej innej długości jest odrzucana przez każdego odbiorcę
nagłówka.

`generateLockValue()` jest celowo losowa, a nie uporządkowana czasowo. Wartość blokady
jest porównywana pod kątem równości podczas zwalniania — chodzi o to, by nikt nie mógł
jej odgadnąć ani odtworzyć, a uporządkowanie byłoby zachętą do takich prób.

## Który wybrać {#choosing}

Używaj `generateUuidV7()` dla wszystkiego, co trafia do tabeli. Używaj szesnastkowych ID z prefiksem
dla bytów żyjących w pamięci lub w liniach logów, gdzie czytający człowiek
zyskuje na informacji, jakiego rodzaju jest to obiekt. Pomocników dla trace i span używaj
wyłącznie w ramach ich protokołu.

Po bezpieczne w URL-ach ID krótsze niż UUID — link do udostępniania, publiczny identyfikator — zajrzyj do
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 znaków w systemie base36 zamiast
36 znaków UUID, bez myślników do eskejpowania ani gubienia przy podwójnym kliknięciu.

Tym, z czego rezygnujesz, jest uporządkowanie i warto dokładnie wyjaśnić dlaczego. Cuid
WPRAWDZIE osadza znacznik czasu w base36 — ale za losową literą początkową, więc
kolejne ID nie sortują się chronologicznie. Zmierzone: 5 000 wywołań z rzędu wychodzi
nieposortowanych, podczas gdy 20 000 UUIDv7 wychodzi już posortowanych.

Rezygnujesz też z *formatu*: kolumny `uuid` w Postgresie oraz każdego narzędzia, które
rozpoznaje ten kształt.

Podsumowując: cuid tam, gdzie ID jest czytane lub wpisywane przez człowieka, a `generateUuidV7()` tam, gdzie
pełni rolę klucza.
