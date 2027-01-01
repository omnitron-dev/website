---
sidebar_position: 5
id: "pl/utilities/msgpack"
slug: "/pl/docs/utilities/msgpack"
title: "Pakiet msgpack"
description: "Kodowanie binarnych wartości RPC, rejestracja typów JavaScript oraz odczyt ramek MessagePack."
locale: "pl"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron używa tego pakietu do kodowania argumentów i wyników wywołań RPC. Domyślny
serializer obsługuje proste struktury danych oraz udostępnia kodeki rozszerzeń dla
wartości języka JavaScript, takich jak `Date`, `Map`, `Set` i `BigInt`.

## Wybór formatu transmisji {#why-messagepack-not-json}

Użyj formatu MessagePack, gdy druga strona komunikacji oczekuje binarnego ładunku
lub oba punkty końcowe współdzielą kodeki rozszerzeń. JSON sprawdza się dobrze w
czytelnych dla człowieka plikach konfiguracyjnych, logach i klientach HTTP. Na
granicy między różnymi językami programowania uzgodnij z drugim punktem końcowym
sposób reprezentacji dat, liczb całkowitych i wartości rozszerzeń.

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

Domyślny serializer rejestruje typy rozszerzeń użyte w tym przykładzie.

## Wbudowane typy natywne {#built-in-native-types}

| Typ | ID rozszerzenia | Uwagi |
| --- | --------------- | ----- |
| `Error` (w tym podklasy) | 126 | nazwa + stos wywołań + komunikat + własne pola niestandardowe |
| `Date` | 125 | znacznik czasu epoki w ms (uint64) |
| `Map<K, V>` | 124 | Klucze mogą być dowolnego kodowalnego typu |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Wzorzec źródłowy + flagi |
| `BigInt` | 120 | Dowolna precyzja (kodowane jako łańcuch znaków) |
| `Long` | 119 | 64-bitowe liczby całkowite przez bibliotekę `long` |
| `Buffer` | format bin | Binarne wejście dla kodera. Dekoder odczytuje zakodowane bajty również z widoku `Uint8Array`. |

Są one rejestrowane przez funkcję `registerCommonTypesFor()` w domyślnym obiekcie
`serializer` w momencie importu, dzięki czemu `encode`/`decode` obsługują je
od razu bez dodatkowej konfiguracji.

## Niestandardowe rozszerzenia {#custom-extensions}

Zarejestruj własny typ w instancji `Serializer` pod unikalnym identyfikatorem.
Typy użytkownika korzystają z zakresu **1–99** (100–109 są zarezerwowane dla Netron,
110–118 dla typów wewnętrznych, 119–126 dla powyższych typów wbudowanych; prawidłowy
zakres to 0–127). Funkcja zwrotna `encode` **zapisuje dane do przekazanego bufora**,
a `decode` z niego odczytuje:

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

Czysta instancja `new Serializer()` jest początkowo pusta — wywołaj
`registerCommonTypesFor`, jeśli potrzebujesz również typów natywnych. Dla wartości
wymagających własnego predykatu zamiast konstruktora klasy użyj
`serializer.registerEncoder(id, check, encode)` w parze z
`serializer.registerDecoder(id, decode)` — pamiętaj, że w przeciwieństwie do
`register()`, w którym `encode(obj, buf)` zapisuje do `SmartBuffer` i zwraca
`void`, funkcja zwrotna `encode(obj)` w `registerEncoder` musi **zwracać `Buffer`**
zawierający zakodowane bajty ładunku. Odbiorca wymaga takiej samej rejestracji, aby
poprawnie zdekodować dany typ.

## Odczyt komunikatu {#safe-decoding--trydecode}

Funkcja `tryDecode` odczytuje pierwszą wartość i zwraca obiekt
`{ value, bytesConsumed }`, gdzie `bytesConsumed` to dokładna długość tej
zakodowanej wartości w bajtach. Zwraca `null` w przypadku niekompletnych danych
wejściowych lub błędu dekodowania. Użyj `decode`, gdy potrzebujesz wyjątku
rzucanego dla kompletnej ramki. Wywołujący zachowuje własność bufora wejściowego
między wywołaniami i może wydzielić pozostałe bajty za pomocą
`subarray(message.bytesConsumed)`. Ten przykład wykorzystuje dwa kompletne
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

Funkcje pomocnicze najwyższego poziomu `decode` oraz `tryDecode` uwzględniają również
bieżące przesunięcie odczytu obiektu `SmartBuffer`. Użyj `serializer.decode(cursor)`,
gdy chcesz przesuwać kursor `SmartBuffer` w miejscu podczas odczytu.

## Pomiar wydajności {#performance}

Przeprowadź testy wydajnościowe dla docelowego ładunku i środowiska
uruchomieniowego. Krótkie żądanie RPC, duża kolekcja i zarejestrowane rozszerzenie
angażują różne ścieżki wykonania. Pakiet porównuje kodowanie i dekodowanie osobno.
W zbudowanym repozytorium Omni uruchom

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pomiary dekodowania wykorzystują wstępnie zakodowane dane wejściowe. Podczas
porównywania dwóch rewizji zanotuj wersję Node, profil obciążenia oraz rozmiar
danych wyjściowych.

## Przesyłanie błędów w obie strony {#error-round-trips}

Obiekty `Error` (oraz ich standardowe podklasy) są kodowane przez wbudowaną
obsługę typu rozszerzenia 126 — właściwości `name`, `message`, `stack` oraz
wszelkie niestandardowe **własne** pola zostają zachowane:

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

Łańcuch znaków ze stosem wywołań po stronie serwera zostaje zachowany, co ułatwia
debugowanie systemów rozproszonych. Zwróć uwagę, że konstruktor jest dopasowywany do
niewielkiej tablicy **wbudowanych** klas błędów (`Error`, `TypeError`,
`RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`);
niestandardowa klasa `class FooError extends Error` przeniesie swoje dane i pole
`.name`, ale po zdekodowaniu stanie się zwykłym obiektem `Error`, a nie instancją
`FooError`. Klasa `Serializer` nie udostępnia metody `registerError`.

## SmartBuffer {#smartbuffer}

Wewnętrzny, automatycznie rozszerzający się bufor, eksportowany ze ścieżki
podrzędnej `./smart-buffer`:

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

Udostępnia typowane metody `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bitowe BE,
64-bitowe BE przez `long`, float/double), narzędzia pomocnicze kursora i bufora
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()` oraz statyczne konstruktory
`SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Rośnie automatycznie i nie
wymaga określania rozmiaru z góry.

## Powierzchnia API {#api-surface}

| Eksport | Zastosowanie |
| --- | --- |
| `encode(value)` | Zakodowanie jednej wartości za pomocą współdzielonej domyślnej instancji kodera. |
| `decode(bytes)` | Odczytanie wartości lub rzucenie błędu dekodowania. |
| `tryDecode(bytes)` | Odczytanie wartości wraz z dokładnym `bytesConsumed` lub zwrócenie `null`. Zobacz [Odczyt komunikatu](#safe-decoding--trydecode). |
| `serializer` | Dostęp do współdzielonej instancji kodującej wraz ze skonfigurowanymi w niej kodekami. |
| `Serializer` | Utworzenie niezależnego rejestru kodeków za pomocą tego nazwanego eksportu. |
| `registerCommonTypesFor(instance)` | Rejestracja popularnych rozszerzeń języka JavaScript z tego pakietu w danej instancji. |
| `SmartBuffer` | Budowanie lub odczyt sekwencji bajtów. Import z `@omnitron-dev/msgpack/smart-buffer`. |

## Zastosowanie w stosie technologicznym {#where-its-used-in-the-stack}

Zarówno serializer pakietów Netron w Titan, jak i przeglądarkowy klient Netron
konfigurują własną instancję `Serializer` z kodekami współdzielonymi przez
komunikujące się węzły. Warstwa pakietów definiuje również referencje do usług
oraz typowane błędy. [Serializacja w Netron](../titan/netron/serialization.md)

## Zgodność formatu transmisji {#spec-compliance}

Zwykłe obiekty kodują swoje własne wyliczalne klucze tekstowe: do 15 par używa
formatu `fixmap`, od 16 do 65 535 par — `map16`, a większe obiekty — `map32`.
Testy dwukierunkowe z pakietem `@msgpack/msgpack` obejmują 65 535, 65 536 oraz
70 000 par. [Formaty map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Obiekt `Map` w języku JavaScript korzysta z rozszerzenia 124 i zachowuje typy
swoich kluczy. Węzły używające innej implementacji potrzebują zgodnych kodeków
dla wartości rozszerzeń Omnitron.

## Kiedy wybrać MessagePack zamiast JSON {#when-to-use-vs-json}

| Kiedy użyć MessagePack | Kiedy użyć JSON |
| ---------------------- | ---------------- |
| RPC wymagające zachowania typów w obie strony | API HTTP debugowalne w przeglądarce |
| Zapis danych, gdzie liczy się rozmiar | Pliki konfiguracyjne |
| Ładunki z dużą ilością danych binarnych | Logi czytelne dla człowieka |
| Komunikacja międzyjęzykowa z zachowaniem struktury | Standardy webowe (REST, GraphQL) |

W samym systemie Omnitron obowiązuje zasada: MessagePack do transmisji sieciowej,
a JSON do konfiguracji i warstwy inspekcji przez człowieka.

## Zobacz też {#see-also}

- [Transporty Netron](../frontend/netron/transports.md) — wykorzystuje ten pakiet jako domyślny format transmisji
- [common](./common.md) — pokrewne narzędzie
- [eventemitter](./eventemitter.md) — używane wspólnie w titan-events
