---
sidebar_position: 7
id: "pl/titan/netron/serialization"
slug: "/pl/docs/titan/netron/serialization"
title: "Serializacja"
description: "msgpack jako format przesyłowy — typy, niestandardowe kodeki, kiedy nadpisywać."
locale: "pl"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# Serializacja {#serialization}

Netron koduje argumenty, wyniki oraz błędy RPC za pomocą `@omnitron-dev/msgpack`.
Zwykłe wartości korzystają z formatów przesyłowych MessagePack. Typy JavaScript
oraz referencje usług Netron używają kodów rozszerzeń uzgodnionych przez obie strony.
Titan oraz klient przeglądarkowy Netron konfigurują te same kontrakty przesyłowe dla tych wartości.
[Zgodność z MessagePack i formatem przesyłowym](../../utilities/msgpack.md#spec-compliance)

## Co serializator obsługuje natywnie {#what-the-serializer-handles-natively}

| Typ                 | Postać przesyłowa                              |
| ------------------- | ---------------------------------------------- |
| `null` | nil |
| `undefined` | rozszerzenie 0, zawierające jeden bajt zerowy |
| `boolean`           | true / false                                   |
| `number`            | int (8/16/32/64) lub float (32/64)             |
| `string`            | utf-8 z prefiksem długości                     |
| `Buffer` | bin (surowe bajty) |
| Zwykłe obiekty      | map                                            |
| Tablice             | array                                          |

Wszystko inne — `Date`, `BigInt`, `Map`, `Set`, niestandardowe klasy —
jest obsługiwane poprzez *zarejestrowane typy* (poniżej).

## Zarejestrowane typy dostarczane przez Titan {#registered-types-titan-ships}

Zarejestrowany typ („rozszerzenie”) to jednobajtowy kod powiązany z funkcjami zwrotnymi
`encode`/`decode`. Kody są jednobajtowe, z zakresu `0..127`, a mapa rejestracji
(`registerCommonTypesFor` w `packages/msgpack/src/index.ts`) dzieli ten zakres w następujący sposób:

- **`119..126`** — typy biblioteki standardowej / środowiska uruchomieniowego (rejestracje typów wspólnych).
- **`110..118`** — zarezerwowane (`TitanError` jest zarejestrowany tutaj, pod kodem `110`, przez warstwę przesyłową Titan).
- **`100..109`** — wewnętrzne mechanizmy proxy i strumieni Netron.
- **`1..99`** — wolne do wykorzystania dla własnych typów niestandardowych.

Typy wspólne rejestrowane przez
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Typ     | Kod   | Postać przesyłowa                                                              |
| ------- | ----- | ------------------------------------------------------------------------------ |
| `Long`  | `119` | flaga bez znaku + 64-bitowy int (pakiet `long`)                                |
| `BigInt`| `120` | zakodowany jako ciąg dziesiętny                                                |
| `RegExp`| `121` | `source` + `flags`                                                             |
| `Set`   | `123` | prefiks rozmiaru + każda wartość                                               |
| `Map`   | `124` | prefiks rozmiaru + każdy `key`, `value`                                        |
| `Date`  | `125` | milisekundy epoki jako `UInt64` (nie ISO)                                      |
| `Error` | `126` | identyfikator błędu standardowego + `name` / `stack` / `message` + własne pola |

(`122` jest zarezerwowany i nieużywany.)

Warstwa przesyłowa Titan
(`packages/titan/src/netron/packet/serializer.ts`) rejestruje pozostałe typy:

| Typ               | Kod   | Uwagi                                                               |
| ----------------- | ----- | ------------------------------------------------------------------- |
| `TitanError`      | `110` | Pełny błąd strukturalny z zachowaniem klasy i kodu                  |
| `Definition`      | `109` | Metadane definicji usługi (wewnętrzne)                              |
| `Reference`       | `108` | Referencja usługi (wewnętrzne powiązanie proxy)                     |
| `StreamReference` | `107` | Uchwyt strumienia (wewnętrzny; zobacz [Strumieniowanie](./streaming.md)) |

`TitanError` (kod `110`) sprawia, że typowane błędy przechodzą przez sieć w nienaruszonym stanie.
Jest on rejestrowany **przed** typami wspólnymi
(`packages/titan/src/netron/packet/serializer.ts`) właśnie po to, aby jego procedura obsługi była sprawdzana przed
ogólną obsługą `Error` (`126`) — `TitanError` dziedziczy po `Error`, więc
bardziej szczegółowy kodek musi mieć pierwszeństwo. Podczas dekodowania odtwarza on odpowiedni
błąd wraz z jego `code`, `message`, polami śledzenia, łańcuchem `cause` oraz
wszystkimi polami specyficznymi dla podklasy (`serviceId`, `requiredPermission`,
`retryAfter`, …). Ślady stosu są **domyślnie pomijane w transmisji**
(`includeStackTraces` w `packages/titan/src/netron/packet/serializer.ts`, polityka bezpieczeństwa T#38), aby uniknąć wycieku
wewnętrznych ścieżek serwera; narzędzia deweloperskie mogą je odczytać lub włączyć za pomocą
`getSerializerErrorOptions()` oraz
`setSerializerErrorOptions({ includeStackTraces: true })`.

## Typy niestandardowe {#custom-types}

Dla typów domenowych, które chcesz przesyłać jako one same (zachowując tożsamość klasy
po stronie odbiorcy), zarejestruj typ we współdzielonym obiekcie `serializer`.
Sygnatura jest **pozycyjna**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` musi mieścić się w zakresie
`0..127`, w przeciwnym razie `register` rzuca `RangeError`; wybierz kod z przedziału użytkownika
**`1..99`**, ponieważ kody `100..126` są zarezerwowane (zobacz tabele
powyżej). Funkcja zwrotna `encode` ma postać `(value, buf) => void`, a funkcja zwrotna
`decode` zwraca odtworzoną wartość. `buf` to
`SmartBuffer`: zapisuj pola za pomocą `serializer.encode(field, buf)` i
odczytuj je z powrotem, w **tej samej kolejności**, za pomocą `serializer.decode(buf)`
(lub użyj bezpośrednio typowanych prymitywów bufora, tak jak robi to wbudowany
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
lub kody się różnią, odbiorca nie będzie w stanie odtworzyć wartości.

## Kiedy NIE używać niestandardowego kodeka {#when-not-to-use-a-custom-codec}

- **Dla danych o strukturze JSON.** Zwykłe obiekty i tablice serializują się
  natywnie. Niestandardowy kodek dla `User` lub `Order` dodaje narzut,
  nie zmieniając semantyki.
- **Dla typów jednorazowych.** Niestandardowe kodeki to element infrastruktury. Jeśli tylko
  jedna metoda używa danego typu, po prostu wyślij zwykły obiekt i odtwórz go
  po drugiej stronie.
- **Gdy strony aktualizują się niezależnie.** Odbiorca rzuca wyjątek przy nieznanym
  kodzie rozszerzenia. Wdróż obsługę odczytu przed rozpoczęciem wysyłania nowego rozszerzenia.

## Limity ładunku {#payload-limits}

Domyślny limit pakietu wynosi **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` w `netron/packet/index.ts`) i można go nadpisać dla każdego
transportu za pomocą opcji `maxPacketSize` (`maxPacketSize` w `netron/transport/types.ts`). Jest on
sprawdzany wewnątrz `decodePacket` **zanim** uruchomi się dekoder msgpack
(`decodePacket` w tym samym pliku), dzięki czemu zbyt duża ramka nie wymusi alokacji
bufora roboczego odpowiedniego rozmiaru i nie spowoduje błędu OOM na hoście. Po przekroczeniu limitu dekodowanie rzuca
`TitanError` z kodem `PAYLOAD_TOO_LARGE` (HTTP 413). TCP dodatkowo
odrzuca pakiet na podstawie *zadeklarowanej* długości jeszcze przed odczytaniem treści
(`TcpTransport`).

Każdy transport ma ponadto własny limit treści/ramki nałożony na wierzchu:
transport HTTP ogranicza treść żądań (domyślnie **10 MB**; publiczna
opcja `maxRequestSize` przyjmuje liczbę bajtów typu `number` albo czytelny ciąg znaków, np.
`'10mb'` — `transport/types.ts`), a WebSocket ma własną opcję liczbową
`maxPayload` (`websocket/types.ts`). Opcja `maxPayloadBytes` nie istnieje.

W przypadku większych transferów (przesyłanie plików, dane masowe) użyj:

- **Metod strumieniowych** — zwracaj porcje danych zamiast jednej dużej tablicy.
- **Transferu poza pasmem (out-of-band)** — przekaż adres URL lub klucz magazynu przez Netron;
  pobierz/prześlij bajty osobną ścieżką HTTP.

## Wierność typów przy serializacji w obie strony {#round-trip-type-fidelity}

Wspólne kodeki kodują `Date` jako milisekundy epoki, `BigInt` jako cyfry dziesiętne,
a `Map` jako liczbę par, po której następują zakodowane klucze i wartości.
`undefined` ma własne rozszerzenie. Pole ustawione na `undefined` pozostaje obecne
po dekodowaniu i można je odróżnić od pola brakującego lub wartości `null`.

Dla danych aplikacji używaj zwykłych rekordów. Niestandardowa klasa wymaga zarejestrowanego
kodeka do odtworzenia instancji. Wartości funkcyjne i grafy cykliczne nie mogą być
przesyłane jako zwykłe rekordy.

## Wydajność {#performance}

Mierz koszty kodowania i dekodowania na reprezentatywnych żądaniach i odpowiedziach.
Jeśli odpowiedź zawiera nieużywane pola, dokonaj projekcji wyniku przed jego zakodowaniem.
Dla kolekcji przekraczających limit pakietu transportu zwróć strumień.
[Benchmarki pakietu](../../utilities/msgpack.md#performance)

## Antywzorce {#anti-patterns}

- **Wysyłanie całych wierszy z bazy danych.** Zapytanie z repozytorium zwraca wiersz ze
  wszystkimi kolumnami, podczas gdy klient potrzebuje trzech z nich. Zredukuj strukturę do mniejszej postaci
  po stronie serwera.
- **Identyfikatory tekstowe jako `BigInt`.** Kodowanie `BigInt` w msgpack polega na
  konwersji na ciąg znaków w obie strony. Jeśli wartość mieści się w `Number`
  (w zakresie `Number.isSafeInteger`), użyj `number`; jeśli jest to 64-bitowe ID z bazy danych, użyj `string`.
- **Kodowanie błędów jako zwykłych obiektów.** Powoduje utratę tożsamości klasy. Używaj
  podklas `TitanError`; kodek frameworka zachowuje ich typ.
