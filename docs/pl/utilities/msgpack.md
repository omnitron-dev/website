---
sidebar_position: 5
id: "pl/utilities/msgpack"
slug: "/pl/docs/utilities/msgpack"
title: "Pakiet msgpack"
description: "Koduj binarne wartości RPC, rejestruj typy JavaScript i odczytuj ramki MessagePack."
locale: "pl"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron używa tego pakietu do kodowania argumentów oraz wyników RPC. Domyślny
serializator obsługuje proste dane i dostarcza kodeki rozszerzeń dla wartości
JavaScript, takich jak `Date`, `Map`, `Set` oraz `BigInt`.

## Wybór formatu transmisji {#why-messagepack-not-json}

Używaj formatu MessagePack, gdy druga strona komunikacji oczekuje danych
binarnych lub gdy oba punkty końcowe współdzielą te same kodeki rozszerzeń.
Format JSON sprawdza się dobrze w czytelnej dla człowieka konfiguracji,
logach oraz klientach HTTP. Na granicy między różnymi językami programowania
uzgodnij z drugim punktem końcowym sposób reprezentacji dat, liczb całkowitych
i wartości rozszerzeń.

## Szybki start {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

Domyślny serializator rejestruje typy rozszerzeń użyte w tym przykładzie.

## Wbudowane typy natywne {#built-in-native-types}

| Typ | ID rozszerzenia | Uwagi |
| ---- | ------ | ----- |
| `Error` (w tym podklasy) | 126 | name + stack + message + własne pola niestandardowe |
| `Date` | 125 | znacznik czasu uint64 w ms |
| `Map<K, V>` | 124 | Klucze mogą być dowolnego typu podlegającego kodowaniu |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Źródło + flagi |
| `BigInt` | 120 | Dowolna precyzja (kodowana jako ciąg znaków) |
| `Long` | 119 | 64-bitowe liczby całkowite z biblioteki `long` |
| `Buffer` | format bin | Binarne dane wejściowe dla kodera. Dekoder odczytuje także zakodowane bajty z widoku `Uint8Array`. |

Typy te są rejestrowane przez `registerCommonTypesFor()` na domyślnym obiekcie
`serializer` w momencie importu, dzięki czemu `encode`/`decode` obsługują je od razu.

## Własne rozszerzenia {#custom-extensions}

Zarejestruj własny typ w instancji `Serializer`, nadając mu unikalny
identyfikator. Typy użytkownika korzystają z zakresu **1–99** (100–109 są
zarezerwowane dla Netron, 110–118 dla typów wewnętrznych, 119–126 dla powyższych
typów wbudowanych; prawidłowy zakres to 0–127). Funkcja zwrotna `encode`
**zapisuje dane do przekazanego bufora**, natomiast `decode` z niego odczytuje:

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Nowo utworzony `new Serializer()` jest początkowo pusty — wywołaj
`registerCommonTypesFor`, jeśli potrzebujesz również typów natywnych. Odbiorca
musi posiadać taką samą rejestrację, aby poprawnie zdekodować dany typ.

## Odczyt komunikatu {#safe-decoding--trydecode}

`tryDecode` odczytuje pierwszą wartość i zwraca `{ value, bytesConsumed }`,
gdzie `bytesConsumed` oznacza dokładną liczbę bajtów zajmowaną przez tę
zakodowaną wartość. W przypadku niepełnych danych wejściowych lub błędu
dekodowania zwraca `null`. Użyj `decode`, gdy dla pełnej ramki potrzebujesz
rzuconego wyjątku błędu. Wywołujący zachowuje kontrolę nad buforem wejściowym
pomiędzy wywołaniami i może wydzielić pozostałe bajty za pomocą
`subarray(message.bytesConsumed)`. Poniższy przykład zawiera dwa kompletne
komunikaty, aby uwidocznić granicę między nimi.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Funkcje pomocnicze `decode` i `tryDecode` najwyższego poziomu uwzględniają także
bieżące przesunięcie odczytu obiektu `SmartBuffer`. Użyj
`serializer.decode(cursor)`, gdy chcesz przesuwać kursor `SmartBuffer` w miejscu
w trakcie odczytu.

## Pomiar wydajności {#performance}

Przeprowadź testy wydajnościowe dla konkretnego ładunku i środowiska
uruchomieniowego, które wdrażasz. Krótkie żądanie RPC, duża kolekcja oraz
zarejestrowane rozszerzenie angażują różne ścieżki wykonania. Pakiet porównuje
kodowanie i dekodowanie osobno. W zbudowanym repozytorium Omni uruchom

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pomiary dekodowania wykorzystują uprzednio zakodowane dane wejściowe. Porównując
dwie rewizje, zanotuj wersję Node, profil obciążenia oraz rozmiar danych
wyjściowych.

## Przesyłanie błędów w obie strony {#error-round-trips}

Obiekty `Error` (oraz ich standardowe podklasy) są kodowane przez wbudowaną
obsługę typu rozszerzenia 126 — `name`, `message`, `stack` oraz wszelkie
niestandardowe **własne** pola zostają zachowane:

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

Ślad stosu po stronie serwera zostaje zachowany, co jest przydatne podczas
debugowania systemów rozproszonych. Zwróć uwagę, że konstruktor jest
dopasowywany do niewielkiej tablicy **wbudowanych** klas błędów (`Error`,
`TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`,
`URIError`); niestandardowa klasa `class FooError extends Error` zachowa swoje
dane oraz właściwość `.name`, ale po zdekodowaniu zostanie odtworzona jako
zwykły `Error`, a nie `FooError`. Klasa `Serializer` nie posiada metody
`registerError`.

## SmartBuffer {#smartbuffer}

Wewnętrzny, automatycznie rozszerzający się kreator bufora, eksportowany ze
ścieżki podrzędnej `./smart-buffer`:

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Udostępnia typowane metody `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE,
64-bit BE przez `long`, float/double), a także `toBuffer()`,
`getRemainingBuffer()` oraz statyczne konstruktory `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()`. Bufor powiększa się automatycznie i nie wymaga
określania rozmiaru z góry.

## Interfejs API {#api-surface}

| Eksport | Zastosowanie |
| --- | --- |
| `encode(value)` | Koduje pojedynczą wartość za pomocą współdzielonego, domyślnego serializatora. |
| `decode(bytes)` | Odczytuje wartość lub rzuca błąd dekodowania. |
| `tryDecode(bytes)` | Odczytuje wartość wraz z jej dokładną wartością `bytesConsumed` lub zwraca `null`. Zobacz [Odczyt komunikatu](#safe-decoding--trydecode). |
| `serializer` | Dostęp do współdzielonej instancji serializującej i zarejestrowanych w niej rozszerzeń. |
| `Serializer` | Tworzy niezależny rejestr kodeków za pomocą tego nazwanego eksportu. |
| `registerCommonTypesFor(instance)` | Rejestruje w danej instancji typowe dla pakietu rozszerzenia JavaScript. |
| `SmartBuffer` | Tworzy lub odczytuje sekwencje bajtów. Importuj z `@omnitron-dev/msgpack/smart-buffer`. |

## Gdzie jest używany {#where-its-used-in-the-stack}

Serializator pakietów Netron w Titan oraz klient przeglądarkowy Netron
konfigurują własne instancje `Serializer` z kodekami współdzielonymi przez
komunikujące się strony. Warstwa pakietów definiuje również referencje do usług
i błędy typowane. [Serializacja w Netron](../titan/netron/serialization.md)

## Zgodność formatu transmisji {#spec-compliance}

Zwykłe obiekty kodują swoje własne wyliczalne klucze tekstowe: do 15 par używa
formatu `fixmap`, od 16 do 65 535 używa `map16`, a większe obiekty korzystają z
`map32`. Testy dwukierunkowe obejmują 65 535, 65 536 oraz 70 000 par z
biblioteką `@msgpack/msgpack`. [Formaty map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Typ `Map` z JavaScript używa rozszerzenia 124 i zachowuje typy swoich kluczy.
Punkty końcowe korzystające z innej implementacji muszą posiadać
odpowiadające kodeki dla wartości rozszerzeń używanych przez Omnitron.

## Kiedy wybrać MessagePack zamiast JSON {#when-to-use-vs-json}

| Użyj MessagePack | Użyj JSON |
| --------------- | -------- |
| RPC, w którym typy muszą być zachowane w obie strony | API HTTP łatwe do debugowania w przeglądarce |
| Przechowywanie danych, gdzie liczy się rozmiar | Pliki konfiguracyjne |
| Ładunki z dużą ilością danych binarnych | Logi czytelne dla człowieka |
| Komunikacja międzyjęzykowa z zachowaniem struktury | Standardy webowe (REST, GraphQL) |

W samym Omnitron: MessagePack służy do transmisji sieciowej, a JSON do warstwy
konfiguracji i inspekcji przez człowieka.

## Zobacz też {#see-also}

- [Transporty Netron](../frontend/netron/transports.md) — używa tego pakietu jako domyślnego formatu transmisji
- [common](./common.md) — pokrewne narzędzie
- [eventemitter](./eventemitter.md) — używane wspólnie w titan-events
