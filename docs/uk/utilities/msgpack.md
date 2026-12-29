---
sidebar_position: 5
id: "uk/utilities/msgpack"
slug: "/uk/docs/utilities/msgpack"
title: "Пакунок msgpack"
description: "Кодування бінарних RPC-значень, реєстрація типів JavaScript та читання фреймів MessagePack."
locale: "uk"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron використовує цей пакунок для кодування аргументів і результатів RPC. Типовий серіалізатор обробляє звичайні дані та надає кодеки розширень для таких значень JavaScript, як `Date`, `Map`, `Set` і `BigInt`.

## Вибір мережевого формату {#why-messagepack-not-json}

Використовуйте MessagePack, коли інша сторона очікує бінарне корисне навантаження або коли обидві сторони спільно використовують кодеки розширень. JSON зручний для людиночитаної конфігурації, журналів і HTTP-клієнтів. На міжмовних межах узгодьте подання дат, цілих чисел і значень розширень з іншою кінцевою точкою.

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

| Тип | ID розширення | Примітки |
| ---- | ------ | ----- |
| `Error` (вкл. підкласи) | 126 | назва + стек + повідомлення + власні користувацькі поля |
| `Date` | 125 | uint64 мс від епохи Unix |
| `Map<K, V>` | 124 | Ключами можуть бути будь-які типи, що піддаються кодуванню |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Вихідний шаблон + прапорці |
| `BigInt` | 120 | Довільна точність (кодується як рядок) |
| `Long` | 119 | 64-бітні цілі числа через бібліотеку `long` |
| `Buffer` | бінарний формат | Бінарний вхід для кодувальника. Декодувальник також читає закодовані байти з представлення `Uint8Array`. |

Реєструються функцією `registerCommonTypesFor()` на типовому екземплярі `serializer` під час імпорту, тому `encode`/`decode` обробляють їх одразу «з коробки».

## Власні розширення {#custom-extensions}

Зареєструйте власний тип у `Serializer` з унікальним ідентифікатором. Користувацькі типи використовують діапазон **1–99** (100–109 зарезервовано для Netron, 110–118 — для внутрішніх типів, 119–126 — для вбудованих типів вище; допустимий діапазон — 0–127). Функція зворотного виклику `encode` **записує дані в наданий буфер**, а `decode` читає з нього:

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

Чистий екземпляр `new Serializer()` спочатку порожній — викличте `registerCommonTypesFor`, якщо вам також потрібні нативні типи. Для значень, які вимагають перевірки власним предикатом замість конструктора класу, використовуйте `serializer.registerEncoder(id, check, encode)` у парі з `serializer.registerDecoder(id, decode)`. Отримувач повинен мати таку саму реєстрацію, щоб коректно декодувати тип.

## Читання повідомлення {#safe-decoding--trydecode}

`tryDecode` читає перше значення та повертає `{ value, bytesConsumed }`, де `bytesConsumed` — це точна довжина цього закодованого значення в байтах. Для неповних вхідних даних або у разі помилки декодування вона повертає `null`. Використовуйте `decode`, коли вам потрібно отримати виняток для повного фрейму. Сторона виклику володіє вхідним буфером між викликами й може відокремити решту байтів за допомогою `subarray(message.bytesConsumed)`. У цьому прикладі використано два повні повідомлення, щоб було видно межу між ними.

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

Допоміжні функції верхнього рівня `decode` і `tryDecode` також враховують поточне зміщення читання `SmartBuffer`. Використовуйте `serializer.decode(cursor)`, коли потрібно просувати курсор `SmartBuffer` на місці в процесі читання.

## Вимірювання продуктивності {#performance}

Вимірюйте продуктивність для того корисного навантаження та середовища виконання, які ви розгортаєте. Короткий RPC-запит, велика колекція та зареєстроване розширення задіюють різні шляхи виконання. Пакунок порівнює кодування та декодування окремо. Зі зібраної робочої копії Omni виконайте

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Для вимірювання декодування використовуються попередньо закодовані вхідні дані. Фіксуйте версію Node, робоче навантаження та розмір вихідних даних під час порівняння двох ревізій.

## Передача й відновлення помилок {#error-round-trips}

`Error` (та його стандартні підкласи) кодуються вбудованим обробником типу розширення 126 — `name`, `message`, `stack`, а також будь-які власні (**own**) користувацькі поля зберігаються:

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

Рядок стека викликів із боку сервера зберігається — це корисно для розподіленого налагодження. Зверніть увагу, що конструктор зіставляється з невеликою таблицею **вбудованих** класів помилок (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); користувацький `class FooError extends Error` передає свої дані та `.name` туди й назад, але декодується як звичайний `Error`, а не як `FooError`. У `Serializer` немає методу `registerError`.

## SmartBuffer {#smartbuffer}

Внутрішній конструктор буфера з автоматичним розширенням, що експортується з підшляху `./smart-buffer`:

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

Надає типізовані методи `writeXxx` / `readXxx` (UInt8/Int8, 16/32-бітні BE, 64-бітні BE через `long`, float/double), допоміжні засоби для курсора та буфера (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()` і статичні конструктори `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Автоматично розширюється — задавати розмір заздалегідь не потрібно.

## Склад API {#api-surface}

| Експорт | Призначення |
| --- | --- |
| `encode(value)` | Закодувати одне значення за допомогою спільного типового серіалізатора. |
| `decode(bytes)` | Прочитати значення або викинути помилку декодування. |
| `tryDecode(bytes)` | Прочитати значення та його точне число `bytesConsumed` або повернути `null`. Див. [Читання повідомлення](#safe-decoding--trydecode). |
| `serializer` | Доступ до спільного серіалізатора та його зареєстрованих розширень. |
| `Serializer` | Створити незалежний реєстр кодеків за допомогою цього іменованого експорту. |
| `registerCommonTypesFor(instance)` | Зареєструвати поширені розширення JavaScript із цього пакунка на екземплярі. |
| `SmartBuffer` | Створювати або читати послідовності байтів. Імпортуйте з `@omnitron-dev/msgpack/smart-buffer`. |

## Де використовується {#where-its-used-in-the-stack}

Пакетний серіалізатор Netron у Titan та браузерний клієнт Netron окремо налаштовують `Serializer` із кодеками, які спільно використовують їхні вузли. Пакетний рівень також визначає посилання на сервіси й типізовані помилки. [Серіалізація Netron](../titan/netron/serialization.md)

## Сумісність на рівні протоколу {#spec-compliance}

Звичайні об'єкти кодують власні перелічувані рядкові ключі: до 15 пар використовують `fixmap`, від 16 до 65 535 — `map16`, а більші об'єкти — `map32`. Двосторонні тести перевіряють обсяги в 65 535, 65 536 і 70 000 пар із `@msgpack/msgpack`. [Формати мап MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map` використовує розширення 124 і зберігає типи своїх ключів. Вузлам, що використовують іншу реалізацію, потрібні відповідні кодеки для значень розширень Omnitron.

## Коли використовувати замість JSON {#when-to-use-vs-json}

| Коли використовувати MessagePack | Коли використовувати JSON |
| --------------- | -------- |
| RPC, де потрібно зберігати типи при передачі туди й назад | HTTP API, які зручно налагоджувати в браузері |
| Сховища, де важливий розмір | Файли конфігурації |
| Навантаження з великою часткою бінарних даних | Людиночитані журнали |
| Міжмовний обмін зі збереженням структури | Вебстандарти (REST, GraphQL) |

Для самого Omnitron: MessagePack — для мережевої передачі, JSON — для рівня конфігурації та перегляду людиною.

## Див. також {#see-also}

- [Транспорти Netron](../frontend/netron/transports.md) — використовує цей формат як типовий мережевий формат
- [common](./common.md) — споріднена утиліта
- [eventemitter](./eventemitter.md) — використовується разом у titan-events
