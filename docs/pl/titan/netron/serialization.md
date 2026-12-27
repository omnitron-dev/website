---
sidebar_position: 7
id: "pl/titan/netron/serialization"
slug: "/pl/docs/titan/netron/serialization"
title: "Serializacja"
description: "msgpack jako format przesyłu — typy, własne kodeki, kiedy nadpisywać."
locale: "pl"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# Serializacja {#serialization}

Netron koduje argumenty, wyniki i błędy RPC za pomocą `@omnitron-dev/msgpack`.
Proste wartości korzystają z formatów przesyłu MessagePack. Typy języka JavaScript oraz referencje do usług
Netron używają kodów rozszerzeń uzgodnionych przez obie strony komunikacji. Titan i klient
przeglądarkowy Netron konfigurują te same kontrakty przesyłu dla tych wartości.
[Zgodność MessagePack i formatu przesyłu](../../utilities/msgpack.md#spec-compliance)

## Co serializator obsługuje natywnie {#what-the-serializer-handles-natively}

| Typ                 | Format przesyłu                         |
| ------------------- | --------------------------------------- |
| `null` | nil |
| `undefined` | rozszerzenie 0, zawierające jeden bajt zerowy |
| `boolean`           | true / false                            |
| `number`            | int (8/16/32/64) lub float (32/64)      |
| `string`            | utf-8 z prefiksem długości              |
| `Buffer` | bin (surowe bajty) |
| Proste obiekty      | map                                     |
| Tablice             | array                                   |

Wszystko inne — `Date`, `BigInt`, `Map`, `Set`, własne klasy —
jest obsługiwane poprzez *zarejestrowane typy* (poniżej).

## Zarejestrowane typy dostarczane przez Titan {#registered-types-titan-ships}

Zarejestrowany typ (typ rozszerzenia) to jednobajtowy kod powiązany z
wywołaniem zwrotnym `encode`/`decode`. Kody zajmują jeden bajt, `0..127`, a
mapa rejestracji (`registerCommonTypesFor` w `packages/msgpack/src/index.ts`) dzieli ten
zakres następująco:

- **`119..126`** — typy biblioteki standardowej / środowiska uruchomieniowego (rejestracje
  typów wspólnych).
- **`110..118`** — zarezerwowane (`TitanError` jest zarejestrowany tutaj, pod numerem
  `110`, przez warstwę przesyłu Titan).
- **`100..109`** — wewnętrzne mechanizmy proxy/strumieni Netron.
- **`1..99`** — wolne dla własnych typów użytkownika.

Typy wspólne rejestrowane przez
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Typ     | Kod   | Format przesyłu                                                 |
| ------- | ----- | --------------------------------------------------------------- |
| `Long`  | `119` | flaga bez znaku + 64-bitowy int (pakiet `long`)                 |
| `BigInt`| `120` | zakodowany jako dziesiętny ciąg znaków                          |
| `RegExp`| `121` | `source` + `flags`                                              |
| `Set`   | `123` | prefiks rozmiaru + każda wartość                                |
| `Map`   | `124` | prefiks rozmiaru + każdy `key`, `value`                         |
| `Date`  | `125` | milisekundy epoki jako `UInt64` (nie ISO)                       |
| `Error` | `126` | identyfikator błędu std + `name` / `stack` / `message` + własne pola |

(`122` jest zarezerwowane i nieużywane.)

Warstwa przesyłu Titan
(`packages/titan/src/netron/packet/serializer.ts`) rejestruje pozostałe:

| Typ               | Kod   | Uwagi                                                    |
| ----------------- | ----- | -------------------------------------------------------- |
| `TitanError`      | `110` | Pełny błąd strukturalny, zachowujący klasę + kod         |
| `Definition`      | `109` | Metadane definicji usługi (wewnętrzne)                   |
| `Reference`       | `108` | Referencja do usługi (wewnętrzna obsługa proxy)          |
| `StreamReference` | `107` | Uchwyt strumienia (wewnętrzne; zob. [Strumieniowanie](./streaming.md)) |

`TitanError` (kod `110`) sprawia, że typowane błędy przechodzą przez
sieć w nienaruszonym stanie. Jest rejestrowany **przed** typami wspólnymi
(`packages/titan/src/netron/packet/serializer.ts`) właśnie po to, aby jego procedura obsługi była sprawdzana przed
ogólną procedurą obsługi `Error` (`126`) — `TitanError` dziedziczy po `Error`, więc
bardziej szczegółowy kodek musi mieć pierwszeństwo. Podczas dekodowania odtwarza on pasujący
błąd wraz z jego `code`, `message`, polami śledzenia, łańcuchem `cause` oraz
wszystkimi polami specyficznymi dla podklasy (`serviceId`, `requiredPermission`,
`retryAfter`, …). Ślady stosu są **domyślnie pomijane przy przesyłaniu**
(`includeStackTraces` w `packages/titan/src/netron/packet/serializer.ts`, polityka bezpieczeństwa T#38), aby zapobiec wyciekowi
wewnętrznych ścieżek serwera; narzędzia deweloperskie mogą je włączyć za pomocą
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Własne typy {#custom-types}

Aby przesyłać typy domenowe jako takie (zachowując tożsamość klasy
po stronie odbiorcy), zarejestruj typ we współdzielonym obiekcie `serializer`.
Sygnatura jest **pozycyjna**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` musi mieścić się w zakresie
`0..127`, w przeciwnym razie `register` rzuci `RangeError`; wybierz kod z zakresu użytkownika
**`1..99`**, ponieważ `100..126` są zarezerwowane (zob. tabele
powyżej). Wywołanie zwrotne `encode` ma postać `(value, buf) => void`, a wywołanie zwrotne
`decode` zwraca odtworzoną wartość. `buf` to
`SmartBuffer`: zapisuj pola za pomocą `serializer.encode(field, buf)` i
odczytuj je z powrotem, w **tej samej kolejności**, za pomocą `serializer.decode(buf)`
(lub używaj bezpośrednio typowanych prymitywów bufora, tak jak wbudowany
kodek `Date` z `writeUInt64BE`/`readUInt64BE`).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Obie strony muszą uzgodnić kod rozszerzenia oraz kolejność i sposób kodowania
jego pól. Każda ze stron może powiązać ten kod z własnym konstruktorem. Jeśli zarejestruje go tylko jedna strona
lub kody będą się różnić, odbiorca nie będzie w stanie odtworzyć wartości.

## Kiedy NIE używać własnego kodeka {#when-not-to-use-a-custom-codec}

- **Dla danych o strukturze JSON.** Proste obiekty i tablice serializują się
  natywnie. Własny kodek dla `User` lub `Order` dodaje narzut
  bez zmiany semantyki.
- **Dla typów jednorazowych.** Własne kodeki to element infrastruktury. Jeśli tylko
  jedna metoda korzysta z danego typu, po prostu wyślij zwykły obiekt i odtwórz go
  po drugiej stronie.
- **Gdy strony aktualizują się niezależnie.** Odbiorca rzuca wyjątek przy nieznanym
  kodzie rozszerzenia. Wdróż obsługę odczytu przed wysłaniem nowego rozszerzenia.

## Limity ładunku {#payload-limits}

Domyślny górny limit pakietu wynosi **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` w `netron/packet/index.ts`) i można go nadpisać dla każdego
transportu za pomocą opcji `maxPacketSize` (`maxPacketSize` w `netron/transport/types.ts`). Jest on
sprawdzany wewnątrz `decodePacket` **zanim** uruchomi się dekoder msgpack
(`decodePacket` w tym samym pliku), dzięki czemu zbyt duża ramka nie wymusi odpowiedniej
alokacji bufora roboczego ani nie wywoła błędu OOM na hoście. Po przekroczeniu limitu dekodowanie rzuca
`TitanError` z kodem `PAYLOAD_TOO_LARGE` (HTTP 413). TCP dodatkowo
odrzuca pakiet na podstawie *zadeklarowanej* długości przed odczytaniem treści
(`TcpTransport`).

Każdy transport nakłada również własny limit treści/ramki:
transport HTTP ogranicza treść żądań (domyślnie **10 MB**; publiczną
opcją jest `maxRequestSize` jako czytelny ciąg znaków, np. `'10mb'` —
`transport/types.ts`), a WebSocket ma własną opcję liczbową
`maxPayload` (`websocket/types.ts`). Opcja `maxPayloadBytes`
nie istnieje.

W przypadku większych transferów (przesyłanie plików, dane masowe) użyj:

- **Metod strumieniowych** — zwracaj porcje danych (chunki) zamiast jednej dużej tablicy.
- **Transferu poza pasmem (out-of-band)** — przekaż adres URL lub klucz magazynu przez Netron;
  pobierz lub wyślij bajty osobną ścieżką HTTP.

## Zachowanie typów w cyklu serializacji i deserializacji {#round-trip-type-fidelity}

Kodeki wspólne kodują `Date` jako milisekundy epoki, `BigInt` jako cyfry dziesiętne
oraz `Map` jako liczbę par, po której następują zakodowane klucze i wartości.
`undefined` ma własne rozszerzenie. Pole ustawione na `undefined` pozostaje obecne
po zdekodowaniu i można je odróżnić od pola brakującego lub `null`.

Do przesyłania danych aplikacji używaj zwykłych rekordów. Własna klasa wymaga zarejestrowanego
kodeka, aby odtworzyć instancję. Funkcji oraz grafów cyklicznych nie można
przesyłać jako zwykłych rekordów.

## Wydajność {#performance}

Mierz koszty kodowania i dekodowania na reprezentatywnych żądaniach i odpowiedziach.
Jeśli odpowiedź zawiera nieużywane pola, dokonaj projekcji wyniku przed jego zakodowaniem.
Dla kolekcji przekraczających limit pakietu transportu zwróć strumień.
[Benchmarki pakietu](../../utilities/msgpack.md#performance)

## Antywzorce {#anti-patterns}

- **Wysyłanie całych wierszy z bazy danych.** Zapytanie do repozytorium zwraca wiersz ze
  wszystkimi kolumnami, a klient potrzebuje trzech z nich. Zastosuj projekcję do mniejszego
  kształtu po stronie serwera.
- **Identyfikatory tekstowe jako `BigInt`.** Kodowanie `BigInt` w msgpack to
  konwersja na ciąg znaków w obie strony. Jeśli wartość mieści się w `Number`
  (w zakresie `Number.isSafeInteger`), użyj `number`; jeśli jest to 64-bitowe ID z bazy danych, użyj `string`.
- **Kodowanie błędów jako zwykłych obiektów.** Powoduje utratę tożsamości klasy. Używaj
  podklas `TitanError`; kodek frameworka zachowuje je w całości.
