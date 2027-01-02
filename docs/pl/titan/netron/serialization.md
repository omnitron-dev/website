---
sidebar_position: 7
id: "pl/titan/netron/serialization"
slug: "/pl/docs/titan/netron/serialization"
title: "Serializacja"
description: "msgpack jako format przesyłowy — typy, niestandardowe kodeki, kiedy nadpisywać."
locale: "pl"
canonicalId: "titan/netron/serialization"
canonicalSha256: "44c3763e2c3348c1"
---

# Serializacja {#serialization}

Netron koduje argumenty, wyniki oraz błędy RPC za pomocą `@omnitron-dev/msgpack`.
Proste wartości używają formatów przesyłowych MessagePack. Typy JavaScript i referencje
do usług Netron używają kodów rozszerzeń uzgodnionych przez obie strony. Titan oraz
klient przeglądarkowy Netron konfigurują te same kontrakty przesyłowe dla tych wartości.
[MessagePack i zgodność formatu przesyłowego](../../utilities/msgpack.md#spec-compliance)

## Co serializator obsługuje natywnie {#what-the-serializer-handles-natively}

| Typ                 | Forma przesyłowa                             |
| ------------------- | -------------------------------------------- |
| `null`              | nil                                          |
| `undefined`         | rozszerzenie 0, zawierające jeden bajt zerowy |
| `boolean`           | true / false                                 |
| `number`            | int (8/16/32/64) lub float (32/64)           |
| `string`            | utf-8 z prefiksem długości                   |
| `Buffer`            | bin (surowe bajty)                           |
| Zwykłe obiekty      | mapa                                         |
| Tablice             | tablica                                      |

Wszystko inne — `Date`, `BigInt`, `Map`, `Set`, niestandardowe klasy —
jest obsługiwane poprzez *zarejestrowane typy* (poniżej).

## Zarejestrowane typy dostarczane przez Titan {#registered-types-titan-ships}

Zarejestrowany typ („rozszerzenie”) to jednobajtowy kod powiązany z funkcją zwrotną
`encode`/`decode`. Kody są jednobajtowe, z zakresu `0..127`, a mapa rejestracji
(`registerCommonTypesFor` w `packages/msgpack/src/index.ts`) dzieli ten zakres
w następujący sposób:

- **`119..126`** — typy biblioteki standardowej / środowiska uruchomieniowego
  (rejestracje typów wspólnych).
- **`110..118`** — zarezerwowane (`TitanError` jest zarejestrowany tutaj, pod
  kodem `110`, przez warstwę przesyłową Titan).
- **`100..109`** — wewnętrzne mechanizmy proxy i strumieniowania Netron.
- **`1..99`** — wolne dla Twoich własnych, niestandardowych typów.

Wspólne typy rejestrowane przez
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Typ     | Kod   | Forma przesyłowa                                                               |
| ------- | ----- | ------------------------------------------------------------------------------ |
| `Long`  | `119` | flaga bez znaku + 64-bitowy int (pakiet `long`)                                |
| `BigInt`| `120` | kodowany jako dziesiętny ciąg znaków                                           |
| `RegExp`| `121` | `source` + `flags`                                                             |
| `Set`   | `123` | prefiks rozmiaru + każda wartość                                               |
| `Map`   | `124` | prefiks rozmiaru + każdy `key`, `value`                                        |
| `Date`  | `125` | milisekundy epoki jako `UInt64` (nie ISO)                                      |
| `Error` | `126` | identyfikator std-error + `name` / `stack` / `message` + własne pola niestandardowe |

(`122` jest zarezerwowany i nieużywany.)

Warstwa przesyłowa Titan
(`packages/titan/src/netron/packet/serializer.ts`) rejestruje pozostałe typy:

| Typ               | Kod   | Uwagi                                                               |
| ----------------- | ----- | ------------------------------------------------------------------- |
| `TitanError`      | `110` | Pełny błąd strukturalny, zachowujący klasę i kod                    |
| `Definition`      | `109` | Metadane definicji usługi (wewnętrzny)                              |
| `Reference`       | `108` | Referencja do usługi (wewnętrzne okablowanie proxy)                 |
| `StreamReference` | `107` | Uchwyt strumienia (wewnętrzny; zobacz [Strumieniowanie](./streaming.md)) |

`TitanError` (kod `110`) sprawia, że typowane błędy są przesyłane przez sieć
w nienaruszonym stanie. Jest on rejestrowany **przed** typami wspólnymi
(`packages/titan/src/netron/packet/serializer.ts`) właśnie po to, aby jego procedura
obsługi była sprawdzana przed ogólną obsługą `Error` (`126`) — `TitanError`
dziedziczy po `Error`, więc bardziej szczegółowy kodek musi mieć pierwszeństwo.
Podczas dekodowania odtwarza pasujący błąd wraz z jego `code`, `message`, polami
śledzenia, łańcuchem `cause` oraz wszelkimi polami specyficznymi dla podklasy
(`serviceId`, `requiredPermission`, `retryAfter`, …). Ślady stosu są **domyślnie
pomijane podczas przesyłania** (`includeStackTraces` w
`packages/titan/src/netron/packet/serializer.ts`, polityka bezpieczeństwa T#38),
aby uniknąć wycieku wewnętrznych ścieżek serwera. Wewnętrzne funkcje pomocnicze
`getSerializerErrorOptions()` oraz
`setSerializerErrorOptions({ includeStackTraces: true })` istnieją w
`netron/packet/serializer.ts` na potrzeby wewnętrznej diagnostyki i nie są
reeksportowane z `@omnitron-dev/titan/netron` w wersji `v0.4.47`.

## Typy niestandardowe {#custom-types}

W przypadku typów domenowych, które chcesz przesyłać jako one same (zachowując
tożsamość klasy po stronie odbiorcy), zarejestruj typ we współdzielonym obiekcie
`serializer`. Sygnatura jest **pozycyjna**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` musi
mieścić się w zakresie `0..127`, w przeciwnym razie `register` rzuci `RangeError`;
wybierz kod z pasma użytkownika **`1..99`**, ponieważ zakres `100..126` jest
zarezerwowany (zobacz tabele powyżej). Funkcja zwrotna `encode` ma postać
`(value, buf) => void`, a funkcja `decode` zwraca odtworzoną wartość. `buf` to
`SmartBuffer`: zapisuj pola za pomocą `serializer.encode(field, buf)` i odczytuj
je z powrotem, w **tej samej kolejności**, za pomocą `serializer.decode(buf)`
(lub użyj bezpośrednio typowanych metod prymitywnych bufora, tak jak robi to
wbudowany kodek `Date` z `writeUInt64BE`/`readUInt64BE`).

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

Obie strony muszą być zgodne co do kodu rozszerzenia oraz kolejności i sposobu
kodowania jego pól. Każda ze stron może powiązać ten kod z własnym konstruktorem.
Jeśli zarejestruje go tylko jedna strona lub kody będą się różnić, odbiorca nie
będzie w stanie odtworzyć wartości.

## Kiedy NIE używać niestandardowego kodeka {#when-not-to-use-a-custom-codec}

- **Dla danych o strukturze JSON.** Zwykłe obiekty i tablice serializują się
  natywnie. Niestandardowy kodek dla `User` lub `Order` dodaje narzut, nie
  zmieniając semantyki.
- **Dla typów jednorazowych.** Niestandardowe kodeki to warstwa infrastruktury.
  Jeśli tylko jedna metoda używa danego typu, po prostu prześlij zwykły obiekt
  i odtwórz go po drugiej stronie.
- **Gdy strony aktualizują się niezależnie.** Odbiorca rzuca błąd przy nieznanym
  kodzie rozszerzenia. Wdróż kod odczytujący przed rozpoczęciem wysyłania nowego
  rozszerzenia.

## Limity ładunku {#payload-limits}

Domyślny limit rozmiaru pakietu wynosi **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` w `netron/packet/index.ts`), z możliwością nadpisania
dla każdego transportu poprzez opcję `maxPacketSize` (`maxPacketSize` w
`netron/transport/types.ts`). Jest on sprawdzany wewnątrz `decodePacket` **przed**
uruchomieniem dekodera msgpack (`decodePacket` w tym samym pliku), dzięki czemu
zbyt duża ramka nie wymusi alokacji bufora roboczego o odpowiadającym rozmiarze
i nie doprowadzi do błędu OOM po stronie hosta. Po przekroczeniu limitu dekodowanie
rzuca `TitanError` z kodem `PAYLOAD_TOO_LARGE` (HTTP 413). TCP dodatkowo odrzuca
pakiet na podstawie *zadeklarowanej* długości przed odczytaniem treści
(`TcpTransport`).

Każdy transport nakłada również własny limit treści/ramki: transport HTTP
ogranicza treść żądań (domyślnie **10 MB**; publiczna opcja `maxRequestSize`
przyjmuje zarówno liczbę bajtów typu `number`, jak i czytelny ciąg znaków, np.
`'10mb'` — `transport/types.ts`), natomiast WebSocket ma własną numeryczną
opcję `maxPayload` (`websocket/types.ts`). Nie istnieje opcja `maxPayloadBytes`.

W przypadku większych transferów (przesyłanie plików, dane masowe) użyj:

- **Metod strumieniowych** — zwracaj dane porcjami zamiast jednej dużej tablicy.
- **Transferu poza pasmem (out-of-band)** — przekaż przez Netron adres URL lub
  klucz magazynu danych; pobierz lub prześlij bajty osobną ścieżką HTTP.

## Wierność typów w cyklu serializacji i deserializacji {#round-trip-type-fidelity}

Wspólne kodeki kodują `Date` jako milisekundy epoki, `BigInt` jako cyfry
dziesiętne, a `Map` jako liczbę par, po której następują zakodowane klucze
i wartości. `undefined` ma własne rozszerzenie. Pole ustawione na `undefined`
pozostaje obecne po zdekodowaniu i można je odróżnić od brakującego pola lub `null`.

Dla danych aplikacyjnych używaj zwykłych rekordów. Niestandardowa klasa wymaga
zarejestrowanego kodeka, aby odtworzyć instancję. Wartości funkcyjne i grafy
cykliczne nie mogą być przesyłane jako zwykłe rekordy.

## Wydajność {#performance}

Mierz koszty kodowania i dekodowania na reprezentatywnych żądaniach i odpowiedziach.
Jeśli odpowiedź zawiera nieużywane pola, zawęź strukturę wyniku przed jego
zakodowaniem. W przypadku kolekcji przekraczających limit pakietu transportu
zwracaj strumień.
[Benchmarki pakietu](../../utilities/msgpack.md#performance)

## Antywzorce {#anti-patterns}

- **Przesyłanie całych wierszy z bazy danych.** Zapytanie do repozytorium zwraca
  wiersz ze wszystkimi kolumnami, a klient potrzebuje trzech z nich. Zawęź dane
  do mniejszej struktury po stronie serwera.
- **Ciągi znaków będące identyfikatorami jako `BigInt`.** Kodowanie `BigInt`
  w msgpack polega na konwersji na ciąg znaków w obie strony. Jeśli wartość
  mieści się w `Number` (w zakresie `Number.isSafeInteger`), użyj `number`;
  jeśli jest to 64-bitowe ID z bazy danych, użyj `string`.
- **Kodowanie błędów jako zwykłych obiektów.** Pozbawia to błąd tożsamości
  klasy. Używaj podklas `TitanError`; kodek frameworka zachowuje je w całości.
