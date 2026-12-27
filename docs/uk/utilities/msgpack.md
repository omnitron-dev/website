---
sidebar_position: 5
id: "uk/utilities/msgpack"
slug: "/uk/docs/utilities/msgpack"
title: "Пакет msgpack"
description: "Кодування бінарних значень RPC, реєстрація типів JavaScript і читання фреймів MessagePack."
locale: "uk"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron використовує цей пакет для кодування аргументів і результатів RPC. Стандартний серіалізатор обробляє прості дані та надає кодеки розширень для таких значень JavaScript, як `Date`, `Map`, `Set` і `BigInt`.

## Вибір мережевого формату {#why-messagepack-not-json}

Використовуйте MessagePack, коли інша сторона очікує бінарні дані або обидва вузли використовують спільні кодеки розширень. JSON зручний для конфігурацій, придатних для читання людиною, журналів та HTTP-клієнтів. На межі між різними мовами програмування узгодьте з іншою кінцевою точкою спосіб подання дат, цілих чисел і значень розширень.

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

Стандартний серіалізатор реєструє типи розширень, використані в цьому прикладі.

## Вбудовані нативні типи {#built-in-native-types}

| Тип | ID розширення | Примітки |
| ---- | ------ | ----- |
| `Error` (вкл. підкласи) | 126 | назва + стек + повідомлення + власні користувацькі поля |
| `Date` | 125 | uint64 мс від початку епохи |
| `Map<K, V>` | 124 | Ключами можуть бути будь-які типи, що підлягають кодуванню |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Вихідний шаблон + прапорці |
| `BigInt` | 120 | Довільна точність (кодується як рядок) |
| `Long` | 119 | 64-бітні цілі числа через бібліотеку `long` |
| `Buffer` | бінарний формат | Бінарні вхідні дані для кодера. Декодер також читає закодовані байти з представлення `Uint8Array`. |

Реєструються викликом `registerCommonTypesFor()` на стандартному `serializer` під час імпорту, тому `encode`/`decode` обробляють їх одразу з коробки.

## Користувацькі розширення {#custom-extensions}

Зареєструйте власний тип у `Serializer` з унікальним ідентифікатором. Користувацькі типи використовують діапазон **1–99** (100–109 зарезервовані для Netron, 110–118 — для внутрішніх типів, 119–126 — для наведених вище вбудованих типів; допустимий діапазон — 0–127). Колбек `encode` **записує у переданий буфер**, а `decode` читає з нього:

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

Порожній екземпляр `new Serializer()` не містить жодних розширень — викличте `registerCommonTypesFor`, якщо вам також потрібні нативні типи. Отримувач повинен мати таку саму реєстрацію, щоб коректно декодувати тип.

## Читання повідомлення {#safe-decoding--trydecode}

`tryDecode` зчитує перше значення. Функція повертає `null` у разі неповних вхідних даних або помилки декодування. Використовуйте `decode`, якщо вам потрібно отримати помилку для повного фрейму. Сторона, що викликає функцію, володіє вхідним буфером між викликами.

У гілці `main` поле `bytesConsumed` містить довжину першого закодованого значення. Сторона виклику може зберегти решту байтів для наступного читання. У цьому прикладі використано два повні повідомлення, щоб було видно межу між ними.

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

У версії npm `0.4.12` передавайте у `tryDecode` по одному повному фрейму за раз. Той випуск повертає довжину переданого буфера. У гілці `main` допоміжні функції верхнього рівня також враховують поточне зміщення читання `SmartBuffer`. Використовуйте `serializer.decode(cursor)`, щоб просувати курсор під час читання.

## Вимірювання продуктивності {#performance}

Вимірюйте продуктивність для того навантаження та середовища виконання, яке ви розгортаєте. Короткий запит RPC, велика колекція та зареєстроване розширення задіюють різні шляхи виконання. Пакет порівнює кодування та декодування окремо. Зі зібраної копії репозиторію Omni виконайте:

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Вимірювання декодування у гілці `main` використовують попередньо закодовані вхідні дані. Записуйте версію Node, робоче навантаження та розмір виводу під час порівняння двох ревізій.

## Двостороннє передавання помилок {#error-round-trips}

`Error` (та її стандартні підкласи) кодуються вбудованим обробником типу розширення 126 — поля `name`, `message`, `stack` і будь-які користувацькі **власні** поля зберігаються:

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

Серверний рядок стека викликів зберігається — це зручно для розподіленого налагодження. Зверніть увагу, що конструктор зіставляється з невеликою таблицею **вбудованих** класів помилок (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); користувацький клас `class FooError extends Error` збереже свої дані та `.name` після передавання туди й назад, але декодується як звичайний `Error`, а не як `FooError`. У `Serializer` немає методу `registerError`.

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

Надає типізовані методи `writeXxx` / `readXxx` (UInt8/Int8, 16/32-бітні BE, 64-бітні BE через `long`, float/double), а також `toBuffer()`, `getRemainingBuffer()` і статичні конструктори `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Розширюється автоматично; попередньо задавати розмір не потрібно.

## Публічний API {#api-surface}

| Експорт | Призначення |
| --- | --- |
| `encode(value)` | Закодувати одне значення за допомогою спільного стандартного серіалізатора. |
| `decode(bytes)` | Прочитати значення або викинути помилку декодування. |
| `tryDecode(bytes)` | Прочитати значення та кількість спожитих байтів або повернути `null`. Див. [Читання повідомлення](#safe-decoding--trydecode) щодо особливостей фреймінгу в різних випусках. |
| `serializer` | Отримати доступ до спільного серіалізатора та зареєстрованих у ньому розширень. |
| `Serializer` | Створити незалежний реєстр кодеків за допомогою цього іменованого експорту. |
| `registerCommonTypesFor(instance)` | Зареєструвати поширені розширення JavaScript цього пакета на екземплярі. |
| `SmartBuffer` | Формувати або читати послідовності байтів. Імпортуйте з `@omnitron-dev/msgpack/smart-buffer`. |

## Де використовується {#where-its-used-in-the-stack}

Пакетний серіалізатор Netron у Titan і браузерний клієнт Netron окремо налаштовують `Serializer` із кодеками, спільними для їхніх вузлів. Пакетний рівень також визначає посилання на сервіси та типізовані помилки. [Серіалізація Netron](../titan/netron/serialization.md)

## Сумісність мережевого формату {#spec-compliance}

Звичайні об'єкти кодують власні перелічувані рядкові ключі. У гілці `main` до 15 пар використовують `fixmap`, від 16 до 65 535 — `map16`, а більші об'єкти — `map32`. Двосторонні тести охоплюють 65 535, 65 536 і 70 000 пар із `@msgpack/msgpack`. Кожному вузлу Omnitron, який надсилає або отримує структуру map із понад 65 535 парами, потрібне виправлення з гілки `main`. [Формати map у MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map` використовує розширення 124 і зберігає типи своїх ключів. Вузлам, які використовують іншу реалізацію, потрібні відповідні кодеки для значень розширень Omnitron.

## Коли використовувати замість JSON {#when-to-use-vs-json}

| Використовуйте MessagePack | Використовуйте JSON |
| --------------- | -------- |
| RPC, де потрібно зберігати типи в обох напрямках | HTTP API, зручні для налагодження в браузері |
| Сховище, де важливий розмір | Файли конфігурації |
| Переважно бінарні корисні навантаження | Журнали, придатні для читання людиною |
| Міжмовний обмін зі збереженням структури | Вебстандарти (REST, GraphQL) |

Для самого Omnitron: MessagePack для мережевого обміну, JSON для конфігурації та рівня перегляду людиною.

## Дивіться також {#see-also}

- [Транспорти Netron](../frontend/netron/transports.md) — використовує цей формат як мережевий за замовчуванням
- [common](./common.md) — споріднена утиліта
- [eventemitter](./eventemitter.md) — використовується разом у titan-events
