---
sidebar_position: 5
id: "pl/utilities/msgpack"
slug: "/pl/docs/utilities/msgpack"
title: "Pakiet msgpack"
description: "Koduj binarne wartości RPC, rejestruj typy JavaScript i odczytuj ramki MessagePack."
locale: "pl"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron używa tego pakietu do kodowania argumentów i wyników RPC. Domyślny
serializator obsługuje proste struktury danych oraz udostępnia kodeki
rozszerzeń dla typów JavaScript, takich jak `Date`, `Map`, `Set` i `BigInt`.

## Wybór formatu przesyłu danych {#why-messagepack-not-json}

Użyj formatu MessagePack, gdy druga strona komunikacji oczekuje binarnych
ładunków danych lub oba końce połączenia współdzielą kodeki rozszerzeń.
JSON jest wygodny do czytelnej dla człowieka konfiguracji, logów oraz
klientów HTTP. Na granicy między różnymi językami programowania uzgodnij
z drugim punktem końcowym sposób reprezentacji dat, liczb całkowitych oraz
wartości rozszerzeń.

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
| --- | --------------- | ----- |
| `Error` (w tym podklasy) | 126 | nazwa + ślad stosu + komunikat + własne pola niestandardowe |
| `Date` | 125 | epoka w ms jako uint64 |
| `Map<K, V>` | 124 | Klucze mogą być dowolnego typu możliwego do zakodowania |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Źródło + flagi |
| `BigInt` | 120 | Dowolna precyzja (kodowana jako ciąg znaków) |
| `Long` | 119 | 64-bitowe liczby całkowite z biblioteki `long` |
| `Buffer` | format bin | Binarne wejście dla kodera. Dekoder odczytuje również zakodowane bajty z widoku `Uint8Array`. |

Rejestrowane przez `registerCommonTypesFor()` na domyślnym obiekcie
`serializer` w momencie importu, więc `encode`/`decode` obsługują je
od razu.

## Własne rozszerzenia {#custom-extensions}

Zarejestruj własny typ w instancji `Serializer`, nadając mu unikalny
identyfikator. Typy użytkownika używają zakresu **1–99** (100–109 są
zarezerwowane dla Netron, 110–118 dla typów wewnętrznych, a 119–126 dla
powyższych typów wbudowanych; prawidłowy zakres to 0–127). Wywołanie
zwrotne `encode` **zapisuje dane do dostarczonego bufora**, natomiast
`decode` z niego odczytuje:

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

Pusty `new Serializer()` nie ma żadnych zarejestrowanych typów — wywołaj
`registerCommonTypesFor`, jeśli potrzebujesz również typów natywnych.
Odbiorca wymaga takiej samej rejestracji, aby poprawnie zdekodować dany typ.

## Odczyt wiadomości {#safe-decoding--trydecode}

`tryDecode` odczytuje pierwszą wartość. Zwraca `null` w przypadku
niekompletnych danych wejściowych lub błędu dekodowania. Użyj `decode`,
gdy potrzebujesz wyjątku błędu dla pełnej ramki. Wywołujący jest
właścicielem bufora wejściowego pomiędzy wywołaniami.

Na gałęzi `main` wartość `bytesConsumed` oznacza długość pierwszej
zakodowanej wartości. Wywołujący może zachować pozostałe bajty na potrzeby
kolejnego odczytu. Ten przykład wykorzystuje dwie kompletne wiadomości,
aby granica między nimi była wyraźnie widoczna.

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

W wersji npm `0.4.12` przekazuj do `tryDecode` po jednej kompletnej ramce
naraz. To wydanie raportuje długość całego przekazanego bufora. Na gałęzi
`main` funkcje pomocnicze najwyższego poziomu uwzględniają również bieżące
przesunięcie odczytu obiektu `SmartBuffer`. Użyj `serializer.decode(cursor)`,
aby przesuwać kursor w trakcie odczytu.

## Pomiar wydajności {#performance}

Testuj wydajność dla rzeczywistego ładunku danych i środowiska uruchomieniowego,
w którym wdrażasz aplikację. Krótkie żądanie RPC, duża kolekcja oraz
zarejestrowane rozszerzenie angażują różne ścieżki wykonania. Pakiet
porównuje kodowanie i dekodowanie oddzielnie. Z poziomu zbudowanego repozytorium
Omni uruchom

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Pomiary dekodowania na gałęzi `main` wykorzystują wstępnie zakodowane dane
wejściowe. Podczas porównywania dwóch rewizji zanotuj wersję Node,
charakterystykę obciążenia oraz rozmiar danych wyjściowych.

## Przesyłanie błędów w obie strony {#error-round-trips}

`Error` (oraz jego standardowe podklasy) są kodowane przez wbudowany
mechanizm obsługi typu rozszerzenia 126 — `name`, `message`, `stack` oraz
wszystkie niestandardowe **własne** pola zostają zachowane:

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

Ciąg znaków ze śladem stosu po stronie serwera jest zachowywany — co jest
przydatne w debugowaniu systemów rozproszonych. Zwróć uwagę, że konstruktor
jest dopasowywany do niewielkiej tablicy **wbudowanych** klas błędów
(`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`,
`EvalError`, `URIError`); niestandardowa klasa `class FooError extends Error`
przenosi swoje dane oraz `.name`, ale po zdekodowaniu wraca jako zwykły
`Error`, a nie jako `FooError`. W klasie `Serializer` nie ma metody
`registerError`.

## SmartBuffer {#smartbuffer}

Wewnętrzny, automatycznie rozszerzający się kreator bufora, eksportowany
z podścieżki `./smart-buffer`:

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
64-bit BE za pośrednictwem `long`, float/double), a także `toBuffer()`,
`getRemainingBuffer()` oraz statyczne konstruktory `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()`. Rozszerza się automatycznie; nie wymaga
wcześniejszego określania rozmiaru.

## Powierzchnia API {#api-surface}

| Eksport | Zastosowanie |
| --- | --- |
| `encode(value)` | Zakoduj jedną wartość za pomocą współdzielonego domyślnego serializatora. |
| `decode(bytes)` | Odczytaj wartość lub zgłoś błąd dekodowania. |
| `tryDecode(bytes)` | Odczytaj wartość i liczbę zużytych bajtów albo zwróć `null`. Zobacz [Odczyt wiadomości](#safe-decoding--trydecode), aby poznać szczegóły ramkowania dla poszczególnych wydań. |
| `serializer` | Uzyskaj dostęp do współdzielonej instancji oraz skonfigurowanych w niej kodeków. |
| `Serializer` | Utwórz niezależny rejestr kodeków za pomocą tego nazwanego eksportu. |
| `registerCommonTypesFor(instance)` | Zarejestruj w instancji standardowe rozszerzenia JavaScript z pakietu. |
| `SmartBuffer` | Twórz lub odczytuj sekwencje bajtów. Importuj z `@omnitron-dev/msgpack/smart-buffer`. |

## Gdzie jest używany {#where-its-used-in-the-stack}

Serializator pakietów Netron w Titan oraz klient przeglądarkowy Netron
konfigurują własny `Serializer` z kodekami współdzielonymi przez komunikujące
się strony. Warstwa pakietów definiuje ponadto referencje do usług oraz
typowane błędy. [Serializacja w Netron](../titan/netron/serialization.md)

## Zgodność formatu przesyłu {#spec-compliance}

Zwykłe obiekty kodują swoje własne, wyliczalne klucze będące ciągami znaków.
Na gałęzi `main` do 15 par używa `fixmap`, od 16 do 65 535 używa `map16`,
a większe obiekty używają `map32`. Testy dwukierunkowe obejmują 65 535,
65 536 oraz 70 000 par z użyciem `@msgpack/msgpack`. Każdy węzeł Omnitron
wysyłający lub odbierający mapę powyżej 65 535 par wymaga poprawki z gałęzi
`main`. [Formaty map MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Obiekt JavaScript `Map` używa rozszerzenia 124 i zachowuje typy swoich
kluczy. Węzły korzystające z innej implementacji potrzebują zgodnych
kodeków dla wartości rozszerzeń z Omnitron.

## Kiedy używać zamiast JSON {#when-to-use-vs-json}

| Użyj MessagePack | Użyj JSON |
| ---------------- | --------- |
| RPC, gdzie typy muszą zostać zachowane w obie strony | API HTTP łatwe do debugowania w przeglądarce |
| Przechowywanie danych, gdzie liczy się rozmiar | Pliki konfiguracyjne |
| Ładunki z przewagą danych binarnych | Czytelne dla człowieka logi |
| Komunikacja międzyjęzykowa z zachowaniem struktury | Standardy webowe (REST, GraphQL) |

W samym Omnitron: MessagePack służy do komunikacji sieciowej, a JSON do
warstwy konfiguracji i inspekcji przez człowieka.

## Zobacz także {#see-also}

- [Transporty Netron](../frontend/netron/transports.md) — używa tego pakietu jako domyślnego formatu przesyłu danych
- [common](./common.md) — bliźniacze narzędzie
- [eventemitter](./eventemitter.md) — używane razem w titan-events
