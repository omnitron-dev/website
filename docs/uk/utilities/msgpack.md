---
sidebar_position: 5
id: "uk/utilities/msgpack"
slug: "/uk/docs/utilities/msgpack"
title: "Пакунок msgpack"
description: "Кодування бінарних значень RPC, реєстрація типів JavaScript і читання фреймів MessagePack."
locale: "uk"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron використовує цей пакунок для кодування аргументів і результатів RPC. Типовий серіалізатор обробляє звичайні дані та надає кодеки розширень для таких значень JavaScript, як `Date`, `Map`, `Set` і `BigInt`.

## Вибір формату передавання даних {#why-messagepack-not-json}

Використовуйте MessagePack, коли вузол-отримувач очікує бінарне корисне навантаження або обидва вузли спільно використовують кодеки розширень. JSON зручний для людиночитаної конфігурації, журналів і HTTP-клієнтів. На межі між різними мовами програмування узгодьте з іншою стороною представлення дат, цілих чисел і значень розширень.

## Швидкий старт {#quick-start}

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

Типовий серіалізатор реєструє типи розширень, використані в цьому прикладі.

## Вбудовані нативні типи {#built-in-native-types}

| Тип | Ідентифікатор розширення | Примітки |
| ---- | ------ | ----- |
| `Error` (включно з підкласами) | 126 | name + stack + message + власні додаткові поля |
| `Date` | 125 | uint64 мс від епохи Unix |
| `Map<K, V>` | 124 | Ключами можуть бути будь-які типи, що підлягають кодуванню |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Вихідний шаблон + прапорці |
| `BigInt` | 120 | Довільна точність (кодується як рядок) |
| `Long` | 119 | 64-бітні цілі числа через бібліотеку `long` |
| `Buffer` | формат bin | Бінарні вхідні дані для кодера. Декодер також читає закодовані байти з представлення `Uint8Array`. |

Вони реєструються функцією `registerCommonTypesFor()` у типовому екземплярі `serializer` під час імпорту, тому `encode` і `decode` підтримують їх одразу з коробки.

## Власні розширення {#custom-extensions}

Зареєструйте власний тип у `Serializer` з унікальним ідентифікатором. Користувацькі типи використовують діапазон **1–99** (100–109 зарезервовані для Netron, 110–118 — для внутрішніх типів, 119–126 — для наведених вище вбудованих типів; допустимий діапазон — 0–127). Функція зворотного виклику `encode` **записує дані в наданий буфер**; `decode` зчитує дані з нього:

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

Порожній `new Serializer()` не містить жодних зареєстрованих типів — викличте `registerCommonTypesFor`, якщо вам також потрібні нативні типи. Отримувач повинен мати таку саму реєстрацію, щоб коректно декодувати цей тип.

## Читання повідомлення {#safe-decoding--trydecode}

`tryDecode` читає перше значення та повертає `{ value, bytesConsumed }`, де `bytesConsumed` — точна довжина цього закодованого значення в байтах. Вона повертає `null` у разі неповних вхідних даних або помилки декодування. Використовуйте `decode`, якщо вам потрібна викинута помилка для повного фрейму. Викличник володіє вхідним буфером між викликами й може відокремити решту байтів за допомогою `subarray(message.bytesConsumed)`. У цьому прикладі використовуються два повні повідомлення, щоб межа між ними була наочною.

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

Допоміжні функції верхнього рівня `decode` та `tryDecode` також враховують поточний зсув читання `SmartBuffer`. Використовуйте `serializer.decode(cursor)`, коли потрібно просувати курсор `SmartBuffer` безпосередньо під час читання.

## Вимірювання продуктивності {#performance}

Проводьте бенчмаркінг саме для того корисного навантаження та середовища виконання, яке ви розгортаєте. Короткий RPC-запит, велика колекція та зареєстроване розширення задіюють різні шляхи виконання. Пакунок порівнює кодування та декодування окремо. Зі зібраної робочої копії Omni виконайте:

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Для вимірювань декодування використовуються попередньо закодовані вхідні дані. Порівнюючи дві ревізії, фіксуйте версію Node, характер навантаження та розмір вихідних даних.

## Передавання помилок туди й назад {#error-round-trips}

`Error` (і його стандартні підкласи) кодуються вбудованим обробником типу розширення 126 — `name`, `message`, `stack` і будь-які додаткові **власні** поля зберігаються:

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

Рядок стека із серверного боку зберігається — це зручно для розподіленого зневадження. Зверніть увагу, що конструктор зіставляється з невеликою таблицею **вбудованих** класів помилок (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); власний клас `class FooError extends Error` зберігає свої дані та `.name` під час серіалізації та десеріалізації, але декодується назад як звичайний `Error`, а не як `FooError`. У `Serializer` немає методу `registerError`.

## SmartBuffer {#smartbuffer}

Внутрішній буфер-конструктор з автоматичним збільшенням розміру, що експортується з підшляху `./smart-buffer`:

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

Надає типізовані методи `writeXxx` / `readXxx` (UInt8/Int8, 16/32-бітні BE, 64-бітні BE через `long`, float/double), а також `toBuffer()`, `getRemainingBuffer()` і статичні конструктори `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Буфер автоматично розширюється, тож початковий розмір задавати не потрібно.

## Програмний інтерфейс API {#api-surface}

| Експорт | Призначення |
| --- | --- |
| `encode(value)` | Кодує одне значення за допомогою спільного типового серіалізатора. |
| `decode(bytes)` | Зчитує значення або викидає помилку декодування. |
| `tryDecode(bytes)` | Зчитує значення та точну кількість байтів `bytesConsumed` або повертає `null`. Див. [Читання повідомлення](#safe-decoding--trydecode). |
| `serializer` | Доступ до спільного серіалізатора та його зареєстрованих розширень. |
| `Serializer` | Створює незалежний реєстр кодеків за допомогою цього іменованого експорту. |
| `registerCommonTypesFor(instance)` | Реєструє стандартні розширення JavaScript цього пакунка в переданому екземплярі. |
| `SmartBuffer` | Формує або зчитує послідовності байтів. Імпортується з `@omnitron-dev/msgpack/smart-buffer`. |

## Де використовується у стеку {#where-its-used-in-the-stack}

Пакетний серіалізатор Netron у Titan і браузерний клієнт Netron окремо налаштовують `Serializer` із кодеками, які спільно використовують відповідні вузли. Пакетний рівень також визначає посилання на сервіси та типізовані помилки. [Серіалізація Netron](../titan/netron/serialization.md)

## Сумісність на рівні формату передавання {#spec-compliance}

Звичайні об'єкти кодують свої власні перелічувані рядкові ключі: до 15 пар використовують `fixmap`, від 16 до 65 535 — `map16`, а більші об'єкти — `map32`. Двосторонні тести охоплюють 65 535, 65 536 і 70 000 пар із `@msgpack/msgpack`. [Формати карт MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

`Map` у JavaScript використовує розширення 124 і зберігає типи своїх ключів. Вузлам, які використовують іншу реалізацію, потрібні відповідні кодеки для значень розширень Omnitron.

## Коли використовувати замість JSON {#when-to-use-vs-json}

| Коли варто обрати MessagePack | Коли варто обрати JSON |
| --------------- | -------- |
| RPC, де необхідно зберігати типи під час передавання туди й назад | HTTP API, зручні для зневадження в браузері |
| Сховища, де важливий компактний розмір | Файли конфігурації |
| Навантаження з великою часткою бінарних даних | Людиночитані журнали |
| Міжмовна взаємодія зі збереженням структури | Вебстандарти (REST, GraphQL) |

Для самого Omnitron діє правило: MessagePack — для мережевого протоколу, JSON — для шару конфігурації та перегляду людиною.

## Див. також {#see-also}

- [Транспорти Netron](../frontend/netron/transports.md) — використовує цей пакунок як типовий формат передавання даних
- [common](./common.md) — суміжна утиліта
- [eventemitter](./eventemitter.md) — використовується разом у titan-events
