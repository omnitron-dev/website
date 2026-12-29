---
sidebar_position: 5
id: "pl/utilities/msgpack"
slug: "/pl/docs/utilities/msgpack"
title: "Pakiet msgpack"
description: "Koduj binarne wartości RPC, rejestruj typy JavaScript i odczytuj ramki MessagePack."
locale: "pl"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron używa tego pakietu do kodowania argumentów oraz wyników wywołań RPC. Domyślny
serializer obsługuje proste typy danych i dostarcza kodeki rozszerzeń dla wartości
języka JavaScript, takich jak `Date`, `Map`, `Set` czy `BigInt`.

## Wybór formatu przesyłania danych {#why-messagepack-not-json}

Użyj formatu MessagePack, gdy druga strona komunikacji oczekuje binarnego ładunku
lub obie strony współdzielą kodeki rozszerzeń. JSON sprawdza się w czytelnej dla
człowieka konfiguracji, logach oraz klientach HTTP. Na granicy różnych języków
programowania uzgodnij z drugim punktem końcowym sposób reprezentacji dat, liczb
całkowitych i wartości rozszerzeń.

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

Domyślny serializer rejestruje typy rozszerzeń wykorzystane w tym przykładzie.

## Wbudowane typy natywne {#built-in-native-types}

| Typ | ID rozszerzenia | Uwagi |
| ---- | ------ | ----- |
| `Error` (w tym podklasy) | 126 | name + stack + message + własne pola niestandardowe |
| `Date` | 125 | epoka w ms jako uint64 |
| `Map<K, V>` | 124 | Klucze mogą być dowolnego kodowalnego typu |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Źródło + flagi |
| `BigInt` | 120 | Dowolna precyzja (kodowane jako ciąg znaków) |
| `Long` | 119 | 64-bitowe liczby całkowite przez bibliotekę `long` |
| `Buffer` | format bin | Binarne dane wejściowe dla kodera. Dekoder odczytuje także zakodowane bajty z widoku `Uint8Array`. |

Rejestrowane za pomocą `registerCommonTypesFor()` na domyślnym obiekcie `serializer`
podczas importu, dzięki czemu `encode` i `decode` obsługują je od razu po załadowaniu pakietu.

## Własne rozszerzenia {#custom-extensions}

Zarejestruj własny typ w instancji `Serializer` pod unikalnym identyfikatorem. Typy
użytkownika korzystają z zakresu **1–99** (100–109 są zarezerwowane dla Netron,
110–118 dla typów wewnętrznych, 119–126 dla powyższych typów wbudowanych; prawidłowy
zakres to 0–127). Wywołanie zwrotne `encode` **zapisuje dane do przekazanego bufora**,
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

Pusta instancja `new Serializer()` nie zawiera żadnych wpisów — wywołaj `registerCommonTypesFor`,
jeśli potrzebujesz również typów natywnych. Dla wartości wymagających własnego predykatu
sprawdzającego zamiast konstruktora klasy użyj `serializer.registerEncoder(id, check, encode)`
w parze z `serializer.registerDecoder(id, decode)`. Odbiorca musi mieć taką samą
konfigurację rejestracji, aby poprawnie zdekodować dany typ.

## Odczytywanie wiadomości {#safe-decoding--trydecode}

`tryDecode` odczytuje pierwszą wartość i zwraca `{ value, bytesConsumed }`, gdzie
`bytesConsumed` oznacza dokładną długość tej zakodowanej wartości w bajtach. Zwraca
`null` w przypadku niekompletnych danych wejściowych lub błędu dekodowania. Użyj `decode`,
gdy potrzebujesz zgłoszonego wyjątku dla kompletnej ramki. Wywołujący pozostaje właścicielem
bufora wejściowego między wywołaniami i może wyciąć pozostałe bajty za pomocą
`subarray(message.bytesConsumed)`. Ten przykład wykorzystuje dwie kompletne wiadomości,
dzięki czemu granica między nimi jest wyraźnie widoczna.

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

Funkcje pomocnicze najwyższego poziomu `decode` oraz `tryDecode` respektują również
bieżący offset odczytu bufora `SmartBuffer`. Użyj `serializer.decode(cursor)`,
jeśli chcesz przesuwać kursor `SmartBuffer` bezpośrednio w trakcie odczytu.

## Pomiar wydajności {#performance}

Przeprowadź testy wydajnościowe dla ładunku i środowiska uruchomieniowego, które wdrażasz.
Krótkie żądanie RPC, duża kolekcja oraz zarejestrowane rozszerzenie angażują różne
ścieżki kodu. Pakiet mierzy kodowanie i dekodowanie oddzielnie. W zbudowanym repozytorium Omni uruchom

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pomiary dekodowania korzystają ze wstępnie zakodowanych danych wejściowych. Porównując
dwie rewizje, zapisz wersję Node, profil obciążenia oraz rozmiar danych wyjściowych.

## Przesyłanie błędów w obie strony {#error-round-trips}

Obiekty `Error` (oraz ich standardowe podklasy) są kodowane przez wbudowaną
obsługę rozszerzenia typu 126 — `name`, `message`, `stack` oraz wszystkie
**własne** pola niestandardowe zostają zachowane:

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

Ciąg śladu stosu po stronie serwera zostaje zachowany, co jest przydatne podczas
rozproszonego debugowania. Pamiętaj, że konstruktor jest dopasowywany do niewielkiej
tabeli **wbudowanych** klas błędów (`Error`, `TypeError`, `RangeError`,
`SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); niestandardowa
klasa `class FooError extends Error` zachowa w transmisji swoje dane oraz `.name`,
ale po zdekodowaniu będzie zwykłym obiektem `Error`, a nie `FooError`. Klasa
`Serializer` nie udostępnia metody `registerError`.

## SmartBuffer {#smartbuffer}

Wewnętrzny, automatycznie rozszerzający się kreator bufora, eksportowany
ze ścieżki podrzędnej `./smart-buffer`:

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

Udostępnia typowane metody `writeXxx` / `readXxx` (UInt8/Int8,
16/32-bit BE, 64-bit BE przez `long`, float/double), narzędzia kursora i bufora
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
metody `toBuffer()` i `getRemainingBuffer()` oraz statyczne konstruktory
`SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Bufor rośnie automatycznie,
więc nie wymaga wcześniejszego określania rozmiaru.

## Powierzchnia API {#api-surface}

| Eksport | Zastosowanie |
| --- | --- |
| `encode(value)` | Koduje pojedynczą wartość za pomocą współdzielonego domyślnego serializera. |
| `decode(bytes)` | Odczytuje wartość lub zgłasza błąd dekodowania. |
| `tryDecode(bytes)` | Odczytuje wartość i dokładną liczbę bajtów `bytesConsumed` albo zwraca `null`. Zobacz [Odczytywanie wiadomości](#safe-decoding--trydecode). |
| `serializer` | Dostęp do współdzielonej instancji klasy Serializer oraz dodanych do niej kodeków. |
| `Serializer` | Utwórz niezależny rejestr kodeków za pomocą tego nazwanego eksportu. |
| `registerCommonTypesFor(instance)` | Rejestruje w danej instancji typowe rozszerzenia JavaScript z tego pakietu. |
| `SmartBuffer` | Buduj lub odczytuj sekwencje bajtów. Importuj z `@omnitron-dev/msgpack/smart-buffer`. |

## Zastosowanie w stosie technologicznym {#where-its-used-in-the-stack}

Serializer pakietów Netron w Titan oraz klient przeglądarkowy Netron konfigurują
własne instancje `Serializer` z kodekami współdzielonymi przez komunikujące się strony.
Warstwa pakietów definiuje ponadto referencje usług oraz błędy typowane.
[Serializacja Netron](../titan/netron/serialization.md)

## Zgodność formatu przesyłania {#spec-compliance}

Zwykłe obiekty kodują własne wyliczalne klucze tekstowe: do 15 par używa
formatu `fixmap`, od 16 do 65 535 używa `map16`, a większe obiekty używają `map32`.
Dwukierunkowe testy z `@msgpack/msgpack` obejmują 65 535, 65 536 oraz 70 000 par.
[Formaty map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Obiekt `Map` języka JavaScript wykorzystuje rozszerzenie 124 i zachowuje typy swoich kluczy.
Strony korzystające z innej implementacji wymagają zgodnych kodeków dla wartości rozszerzeń Omnitron.

## Kiedy używać zamiast JSON {#when-to-use-vs-json}

| Użyj MessagePack | Użyj JSON |
| --------------- | -------- |
| RPC, gdzie typy muszą przetrwać przesył w obie strony | API HTTP łatwe do debugowania w przeglądarce |
| Przechowywanie danych, gdzie liczy się rozmiar | Pliki konfiguracyjne |
| Ładunki z dużą ilością danych binarnych | Logi czytelne dla człowieka |
| Komunikacja międzyjęzykowa z zachowaniem struktury | Standardy webowe (REST, GraphQL) |

W samym Omnitron: MessagePack do komunikacji sieciowej, a JSON do konfiguracji
i warstwy inspekcji przez człowieka.

## Zobacz także {#see-also}

- [Transporty Netron](../frontend/netron/transports.md) — używa tego formatu jako domyślnego formatu przesyłania
- [common](./common.md) — siostrzane narzędzie
- [eventemitter](./eventemitter.md) — używane wspólnie w pakiecie titan-events
