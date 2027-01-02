---
sidebar_position: 7
id: "pl/titan/netron/serialization"
slug: "/pl/docs/titan/netron/serialization"
title: "Serializacja"
description: "msgpack jako format przesyłowy — typy, własne kodeki, kiedy je nadpisywać."
locale: "pl"
canonicalId: "titan/netron/serialization"
canonicalSha256: "b6b74bf242bc5228"
---

# Serializacja {#serialization}

Netron koduje argumenty, wyniki oraz błędy RPC za pomocą `@omnitron-dev/msgpack`.
Proste wartości korzystają z formatów przesyłowych MessagePack. Typy JavaScript
oraz referencje do usług Netron używają kodów rozszerzeń uzgodnionych przez obie
strony komunikacji. Titan oraz klient przeglądarkowy Netron konfigurują dla tych
wartości te same kontrakty przesyłowe.
[MessagePack i zgodność formatu przesyłowego](../../utilities/msgpack.md#spec-compliance)

## Co serializator obsługuje natywnie {#what-the-serializer-handles-natively}

| Typ            | Postać przesyłowa                         |
| -------------- | ----------------------------------------- |
| `null`         | nil                                       |
| `undefined`    | rozszerzenie 0, zawierające jeden bajt zerowy |
| `boolean`      | true / false                              |
| `number`       | int (8/16/32/64) lub float (32/64)        |
| `string`       | utf-8 z prefiksem długości                |
| `Buffer`       | bin (surowe bajty)                        |
| Zwykłe obiekty | map                                       |
| Tablice        | array                                     |

Wszystko inne — `Date`, `BigInt`, `Map`, `Set`, własne klasy —
jest obsługiwane poprzez *zarejestrowane typy* (poniżej).

## Zarejestrowane typy dostarczane przez Titan {#registered-types-titan-ships}

Zarejestrowany typ („rozszerzenie”) to jednobajtowy kod powiązany z funkcją
zwrotną `encode`/`decode`. Kody zajmują jeden bajt, `0..127`, a mapa
rejestracji (`registerCommonTypesFor` w `packages/msgpack/src/index.ts`) dzieli
ten zakres w następujący sposób:

- **`119..126`** — typy biblioteki standardowej i środowiska uruchomieniowego
  (rejestracje typów wspólnych).
- **`110..118`** — zarezerwowane (`TitanError` jest zarejestrowany tutaj, pod
  kodem `110`, przez warstwę przesyłową Titan).
- **`100..109`** — własne mechanizmy proxy i strumieniowania Netron.
- **`1..99`** — wolne dla Twoich własnych typów niestandardowych.

Typy wspólne rejestrowane przez
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`):

| Typ      | Kod   | Postać przesyłowa                                                     |
| -------- | ----- | --------------------------------------------------------------------- |
| `Long`   | `119` | flaga unsigned + 64-bitowy int (pakiet `long`)                        |
| `BigInt` | `120` | kodowany jako dziesiętny ciąg znaków                                  |
| `RegExp` | `121` | `source` + `flags`                                                    |
| `Set`    | `123` | prefiks rozmiaru + każda wartość                                      |
| `Map`    | `124` | prefiks rozmiaru + każda para `key`, `value`                          |
| `Date`   | `125` | milisekundy epoki jako `UInt64` (nie ISO)                             |
| `Error`  | `126` | identyfikator std-error + `name` / `stack` / `message` + własne pola niestandardowe |

(`122` jest zarezerwowany i nieużywany.)

Warstwa przesyłowa Titan
(`packages/titan/src/netron/packet/serializer.ts`) rejestruje pozostałe:

| Typ               | Kod   | Uwagi                                              |
| ----------------- | ----- | -------------------------------------------------- |
| `TitanError`      | `110` | Strukturalny `TitanError`, zachowujący `name`, `code`, `details` oraz własne pola (po dekodowaniu bazowy prototyp `TitanError`) |
| `Definition`      | `109` | Metadane definicji usługi (wewnętrzne)             |
| `Reference`       | `108` | Referencja do usługi (wewnętrzny mechanizm proxy)  |
| `StreamReference` | `107` | Uchwyt strumienia (wewnętrzny; zobacz [Strumieniowanie](./streaming.md)) |

`TitanError` (kod `110`) sprawia, że typowane błędy przechodzą przez sieć w
nienaruszonym stanie. Jest rejestrowany **przed** typami wspólnymi
(`packages/titan/src/netron/packet/serializer.ts`) właśnie po to, by jego obsługa
była sprawdzana przed ogólnym kodekiem `Error` (`126`) — `TitanError` dziedziczy
po `Error`, więc bardziej szczegółowy kodek musi mieć pierwszeństwo. Po
zdekodowaniu odtwarza bazowy obiekt `TitanError` niosący oryginalne `name`,
`code`, `message`, pola śledzenia, łańcuch `cause` oraz własne wyliczalne pola
podklas (`serviceId`, `requiredPermission`, `retryAfter`, …) — prototypy podklas
dla `instanceof` nie są odtwarzane po drugiej stronie, dlatego odbiorcy powinni
rozgałęziać logikę na podstawie `e.code` (lub `e.name`). Ślady stosu są
**domyślnie pomijane w przesyle** (`includeStackTraces` w
`packages/titan/src/netron/packet/serializer.ts`, polityka bezpieczeństwa T#38),
aby uniknąć ujawniania wewnętrznych ścieżek serwera. Wewnętrzne funkcje pomocnicze
`getSerializerErrorOptions()` oraz
`setSerializerErrorOptions({ includeStackTraces: true })` istnieją w
`netron/packet/serializer.ts` na potrzeby wewnętrznej diagnostyki i nie są
reeksportowane z `@omnitron-dev/titan/netron` w wersji `v0.4.51`.

## Typy niestandardowe {#custom-types}

W przypadku typów domenowych, które chcesz przesyłać jako takie same typy
(zachowując tożsamość klasy po stronie odbiorcy), zarejestruj typ we
współdzielonym obiekcie `serializer`. Sygnatura jest **pozycyjna**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). Wartość `typeCode`
musi mieścić się w zakresie `0..127`, w przeciwnym razie `register` rzuca
`RangeError`; wybierz kod z zakresu użytkownika **`1..99`**, ponieważ kody
`100..126` są zarezerwowane (zobacz tabele powyżej). Funkcja zwrotna `encode`
ma postać `(value, buf) => void`, a `decode` zwraca odtworzoną wartość. `buf` to
obiekt `SmartBuffer`: zapisuj pola za pomocą `serializer.encode(field, buf)` i
odczytuj je z powrotem w **tej samej kolejności** za pomocą
`serializer.decode(buf)` (lub korzystaj bezpośrednio z typowanych metod bufora,
tak jak robi to wbudowany kodek `Date` z `writeUInt64BE`/`readUInt64BE`).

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

Obie strony komunikacji muszą uzgodnić kod rozszerzenia oraz kolejność i sposób
kodowania jego pól. Każda ze stron może powiązać ten kod z własnym
konstruktorem. Jeśli zarejestruje go tylko jedna strona albo kody będą się
różnić, odbiorca nie będzie w stanie odtworzyć wartości.

## Kiedy NIE używać własnego kodeka {#when-not-to-use-a-custom-codec}

- **Dla danych o strukturze JSON.** Zwykłe obiekty i tablice serializują się
  natywnie. Własny kodek dla `User` czy `Order` dodaje narzut bez zmiany
  semantyki.
- **Dla jednorazowych typów.** Własne kodeki to element infrastruktury. Jeśli
  dany typ jest używany tylko w jednej metodzie, po prostu prześlij zwykły
  obiekt i odtwórz go po drugiej stronie.
- **Gdy strony są aktualizowane niezależnie.** Odbiorca rzuca błąd przy
  nieznanym kodzie rozszerzenia. Wdróż obsługę odczytu, zanim zaczniesz wysyłać
  nowe rozszerzenie.

## Limity rozmiaru ładunku {#payload-limits}

Domyślny górny limit pakietu wynosi **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` w `netron/packet/index.ts`) i można go nadpisać dla
danego transportu za pomocą opcji `maxPacketSize` (`maxPacketSize` w
`netron/transport/types.ts`). Jest on sprawdzany wewnątrz `decodePacket`
**zanim** uruchomi się dekoder msgpack (`decodePacket` w tym samym pliku),
dzięki czemu zbyt duża ramka nie wymusi alokacji bufora roboczego odpowiedniego
rozmiaru i nie doprowadzi do błędu OOM na hoście. Po przekroczeniu limitu
dekodowanie rzuca `TitanError` z kodem `PAYLOAD_TOO_LARGE` (HTTP 413). Transport
TCP dodatkowo odrzuca ramkę na podstawie *zadeklarowanej* długości jeszcze przed
odczytaniem treści (`TcpTransport`).

Każdy transport ma ponadto własny limit treści/ramki nakładany powyżej:
transport HTTP ogranicza rozmiar treści żądania (domyślnie **10 MB**;
`TransportOptions.maxRequestSize` ma typ czytelnego dla człowieka ciągu `string`,
np. `'10mb'`, `'512kb'` lub `'1024b'` w `transport/types.ts`, choć `server.ts` w
czasie wykonania parsuje również liczby bajtów), a WebSocket ma własny
numeryczny parametr `maxPayload` (`websocket/types.ts`). Opcja
`maxPayloadBytes` nie istnieje.

W przypadku większych transferów (przesyłanie plików, dane masowe) użyj:

- **Metod strumieniujących** — zwracaj porcje danych zamiast jednej dużej
  tablicy.
- **Transferu poza pasmem** — przekaż przez Netron adres URL lub klucz w
  pamięci masowej, a bajty pobierz lub wyślij osobną ścieżką HTTP.

## Wierność typów w pełnym cyklu przesyłania {#round-trip-type-fidelity}

Wspólne kodeki kodują `Date` jako milisekundy epoki, `BigInt` jako cyfry
dziesiętne, a `Map` jako liczbę par, po której następują zakodowane klucze i
wartości. Typ `undefined` ma własne rozszerzenie. Pole ustawione na `undefined`
pozostaje obecne po dekodowaniu i można je odróżnić od pola brakującego oraz od
`null`.

Dla danych aplikacji używaj zwykłych rekordów. Własna klasa wymaga
zarejestrowanego kodeka, aby odtworzyć jej instancję. Wartości funkcyjne oraz
grafy cykliczne nie mogą być przesyłane jako zwykłe rekordy.

## Wydajność {#performance}

Mierz koszt kodowania i dekodowania na reprezentatywnych żądaniach i
odpowiedziach. Jeśli odpowiedź zawiera nieużywane pola, dokonaj projekcji wyniku
przed jego zakodowaniem. W przypadku kolekcji przekraczających limit pakietu
transportu zwróć strumień.
[Benchmarki pakietu](../../utilities/msgpack.md#performance)

## Antywzorce {#anti-patterns}

- **Wysyłanie całych wierszy z bazy danych.** Pobranie z repozytorium zwraca
  wiersz ze wszystkimi kolumnami, podczas gdy klient potrzebuje trzech z nich.
  Zastosuj projekcję do mniejszej struktury po stronie serwera.
- **Identyfikatory tekstowe jako `BigInt`.** Kodowanie `BigInt` w msgpack polega
  na konwersji do ciągu znaków w obie strony. Jeśli wartość mieści się w
  `Number` (w zakresie `Number.isSafeInteger`), użyj `number`; jeśli jest to
  64-bitowy identyfikator z bazy danych, użyj `string`.
- **Kodowanie błędów jako zwykłych obiektów.** Powoduje utratę struktury
  `TitanError`, `code` oraz `name`. Rzucaj `TitanError` (lub jego podklasy), aby
  kodek zachował `name`, `code`, `details` oraz własne pola wyliczalne (po
  stronie odbiorcy rozróżniaj błędy na podstawie `e.code` lub `e.name`).
