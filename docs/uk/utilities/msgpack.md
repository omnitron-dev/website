---
sidebar_position: 5
id: "uk/utilities/msgpack"
slug: "/uk/docs/utilities/msgpack"
title: "Пакет msgpack"
description: "Кодування бінарних значень RPC, реєстрація типів JavaScript і зчитування фреймів MessagePack."
locale: "uk"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron використовує цей пакет для кодування аргументів і результатів RPC. Типовий серіалізатор обробляє прості дані та надає кодеки розширень для таких значень JavaScript, як `Date`, `Map`, `Set` і `BigInt`.

## Вибір мережевого формату {#why-messagepack-not-json}

Використовуйте MessagePack, коли інша сторона очікує бінарне корисне навантаження або обидві сторони спільно використовують кодеки розширень. JSON зручний для людиночитних конфігурацій, журналів та HTTP-клієнтів. На міжмовних межах узгодьте представлення дат, цілих чисел і значень розширень із віддаленою стороною.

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
| `Error` (вкл. підкласи) | 126 | name + stack + message + власні користувацькі поля |
| `Date` | 125 | uint64 мс від епохи |
| `Map<K, V>` | 124 | Ключами може бути будь-який тип, що підтримує кодування |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Шаблон + прапорці |
| `BigInt` | 120 | Довільна точність (кодується як рядок) |
| `Long` | 119 | 64-бітні цілі числа через бібліотеку `long` |
| `Buffer` | бінарний формат | Бінарні вхідні дані для кодера. Декодер також зчитує закодовані байти з представлення `Uint8Array`. |

Вони реєструються функцією `registerCommonTypesFor()` у типовому екземплярі `serializer` під час імпорту, тому `encode`/`decode` обробляють їх одразу «з коробки».

## Користувацькі розширення {#custom-extensions}

Зареєструйте власний тип у `Serializer` з унікальним ідентифікатором. Користувацькі типи використовують діапазон **1–99** (100–109 зарезервовано для Netron, 110–118 — для внутрішніх типів, 119–126 — для наведених вище вбудованих типів; допустимий діапазон становить 0–127). Функція зворотного виклику `encode` **записує дані в наданий буфер**, а `decode` зчитує з нього:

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

Чистий екземпляр `new Serializer()` створюється порожнім — викличте `registerCommonTypesFor`, якщо вам також потрібні нативні типи. Для значень, які потребують власної перевірки предикатом замість конструктора класу, використовуйте `serializer.registerEncoder(id, check, encode)` у парі з `serializer.registerDecoder(id, decode)` — зверніть увагу, що на відміну від `register()`, чий колбек `encode(obj, buf)` записує дані в `SmartBuffer` і повертає `void`, колбек `encode(obj)` методу `registerEncoder` має **повертати `Buffer`**, що містить закодовані байти корисного навантаження. Для коректного декодування типу отримувачу потрібна така сама реєстрація.

## Зчитування повідомлення {#safe-decoding--trydecode}

`tryDecode` зчитує перше значення й повертає `{ value, bytesConsumed }`, де `bytesConsumed` — точна довжина цього закодованого значення в байтах. Вона повертає `null` у разі неповних вхідних даних або помилки декодування. Використовуйте `decode`, коли вам потрібно отримати викинуту помилку для повного фрейму. Сторона виклику володіє вхідним буфером між викликами й може відокремити решту байтів за допомогою `subarray(message.bytesConsumed)`. У цьому прикладі використано два повні повідомлення, щоб було видно межу між ними.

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

Допоміжні функції верхнього рівня `decode` і `tryDecode` також враховують поточний зсув читання `SmartBuffer`. Використовуйте `serializer.decode(cursor)`, коли потрібно просувати курсор `SmartBuffer` безпосередньо під час читання.

## Вимірювання продуктивності {#performance}

Проводьте тестування продуктивності для того корисного навантаження та середовища виконання, які ви розгортаєте. Короткий RPC-запит, велика колекція та зареєстроване розширення задіюють різні шляхи виконання. Пакет порівнює кодування та декодування окремо. Зі зібраної робочої копії Omni виконайте

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Вимірювання декодування використовують попередньо закодовані вхідні дані. Під час порівняння двох ревізій фіксуйте версію Node, навантаження та розмір вихідних даних.

## Передавання помилок туди й назад {#error-round-trips}

`Error` (та його стандартні підкласи) кодуються вбудованим обробником типу розширення 126 — `name`, `message`, `stack` і будь-які користувацькі **власні** поля зберігаються:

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

Серверний рядок стека викликів зберігається — це корисно для розподіленого налагодження. Зверніть увагу, що конструктор зіставляється з невеликою таблицею **вбудованих** класів помилок (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); користувацький клас `class FooError extends Error` передає свої дані та `.name`, але декодується назад як звичайний `Error`, а не як `FooError`. У `Serializer` немає методу `registerError`.

## SmartBuffer {#smartbuffer}

Внутрішній конструктор буферів з автоматичним розширенням, що експортується з підшляху `./smart-buffer`:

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

Надає типізовані методи `writeXxx` / `readXxx` (UInt8/Int8, 16/32-біт BE, 64-біт BE через `long`, float/double), допоміжні методи курсора та буфера (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()`, а також статичні конструктори `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Автоматично збільшується; попереднє задання розміру не потрібне.

## Інтерфейс API {#api-surface}

| Експорт | Призначення |
| --- | --- |
| `encode(value)` | Закодувати одне значення за допомогою спільного типового серіалізатора. |
| `decode(bytes)` | Зчитати значення або викинути помилку декодування. |
| `tryDecode(bytes)` | Зчитати значення та його точний розмір `bytesConsumed`, або повернути `null`. Див. [Зчитування повідомлення](#safe-decoding--trydecode). |
| `serializer` | Отримати доступ до спільного серіалізатора та його зареєстрованих розширень. |
| `Serializer` | Створити незалежний реєстр кодеків за допомогою цього іменованого експорту. |
| `registerCommonTypesFor(instance)` | Зареєструвати спільні розширення JavaScript пакета на переданому екземплярі. |
| `SmartBuffer` | Формувати або зчитувати послідовності байтів. Імпортуйте з `@omnitron-dev/msgpack/smart-buffer`. |

## Де використовується у стеку {#where-its-used-in-the-stack}

Пакетний серіалізатор Netron у Titan та браузерний клієнт Netron окремо налаштовують `Serializer` із кодеками, спільними для їхніх вузлів. Пакетний рівень також визначає посилання на сервіси та типізовані помилки. [Серіалізація Netron](../titan/netron/serialization.md)

## Сумісність на рівні формату {#spec-compliance}

Звичайні об'єкти кодують власні перелічувані рядкові ключі: до 15 пар використовують `fixmap`, від 16 до 65 535 — `map16`, а більші об'єкти — `map32`. Двонапрямні тести охоплюють 65 535, 65 536 і 70 000 пар із `@msgpack/msgpack`. [Формати словників MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

`Map` у JavaScript використовує розширення 124 і зберігає типи своїх ключів. Вузлам, які використовують іншу реалізацію, потрібні відповідні кодеки для значень розширень Omnitron.

## Коли використовувати замість JSON {#when-to-use-vs-json}

| Використовуйте MessagePack | Використовуйте JSON |
| --------------- | -------- |
| RPC, де типи мають зберігатися в обох напрямках | HTTP API, зручні для налагодження в браузері |
| Сховища, де важливий розмір | Файли конфігурації |
| Навантаження з великою часткою бінарних даних | Людиночитні журнали |
| Міжмовний обмін зі збереженням структури | Вебстандарти (REST, GraphQL) |

Для самого Omnitron: MessagePack — для мережевої передачі, JSON — для рівня конфігурації та перегляду людиною.

## Дивіться також {#see-also}

- [Транспорти Netron](../frontend/netron/transports.md) — використовують цей формат як типовий мережевий формат
- [common](./common.md) — супутня утиліта
- [eventemitter](./eventemitter.md) — використовується разом у titan-events
