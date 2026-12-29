---
sidebar_position: 5
id: "ru/utilities/msgpack"
slug: "/ru/docs/utilities/msgpack"
title: "Пакет msgpack"
description: "Кодирование бинарных значений RPC, регистрация типов JavaScript и чтение фреймов MessagePack."
locale: "ru"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron использует этот пакет для кодирования аргументов и результатов RPC.
Сериализатор по умолчанию обрабатывает обычные данные и предоставляет кодеки
расширений для таких значений JavaScript, как `Date`, `Map`, `Set` и `BigInt`.

## Выбор формата передачи {#why-messagepack-not-json}

Используйте MessagePack, когда другой узел ожидает бинарную полезную нагрузку
или оба узла разделяют общие кодеки расширений. JSON удобен для человекочитаемой
конфигурации, журналов и HTTP-клиентов. На межъязыковой границе согласуйте
представление дат, целых чисел и значений расширений с противоположной стороной.

## Быстрый старт {#quick-start}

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

Сериализатор по умолчанию регистрирует типы расширений, используемые в этом примере.

## Встроенные нативные типы {#built-in-native-types}

| Тип | Идентификатор расширения (Ext id) | Примечания |
| ---- | ------ | ----- |
| `Error` (включая подклассы) | 126 | name + stack + message + собственные пользовательские поля |
| `Date` | 125 | эпоха в миллисекундах `uint64` |
| `Map<K, V>` | 124 | Ключами может быть любой кодируемый тип |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Исходное выражение + флаги |
| `BigInt` | 120 | Произвольная точность (кодируется как строка) |
| `Long` | 119 | 64-битные целые числа через библиотеку `long` |
| `Buffer` | bin format | Бинарный ввод для кодировщика. Декодер также читает закодированные байты из представления `Uint8Array`. |

Регистрируются вызовом `registerCommonTypesFor()` на экземпляре `serializer`
по умолчанию при импорте, поэтому `encode`/`decode` обрабатывают их «из коробки».

## Пользовательские расширения {#custom-extensions}

Зарегистрируйте собственный тип в `Serializer` с уникальным идентификатором.
Пользовательские типы используют диапазон **1–99** (100–109 зарезервированы для Netron,
110–118 — для внутренних типов, 119–126 — для встроенных типов выше; допустимый
диапазон — 0–127). Обратный вызов `encode` **записывает данные в переданный буфер**;
`decode` читает из него:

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

Новый экземпляр `new Serializer()` изначально пуст — вызовите `registerCommonTypesFor`,
если вам также нужны нативные типы. Для значений, требующих пользовательской
проверки предикатом вместо конструктора класса, используйте
`serializer.registerEncoder(id, check, encode)` в паре с
`serializer.registerDecoder(id, decode)`. Получателю требуется такая же
регистрация для корректного декодирования типа.

## Чтение сообщения {#safe-decoding--trydecode}

`tryDecode` считывает первое значение и возвращает `{ value, bytesConsumed }`, где
`bytesConsumed` — точная длина этого закодированного значения в байтах. Функция
возвращает `null` при неполных входных данных или ошибке декодирования. Используйте
`decode`, если вам нужно получить выбрасываемую ошибку для полного фрейма.
Вызывающий код владеет входным буфером между вызовами и может отрезать оставшиеся
байты с помощью `subarray(message.bytesConsumed)`. В этом примере используются два
полных сообщения, чтобы граница между ними была наглядно видна.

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

Функции верхнего уровня `decode` и `tryDecode` также учитывают текущее смещение
чтения экземпляра `SmartBuffer`. Используйте `serializer.decode(cursor)`, если хотите
продвигать курсор `SmartBuffer` на месте по мере чтения.

## Измерение производительности {#performance}

Проводите бенчмарки на тех нагрузках и в той среде выполнения, которые вы
развёртываете. Короткий RPC-запрос, большая коллекция и зарегистрированное
расширение задействуют разные ветви кода. Пакет сравнивает кодирование и
декодирование по отдельности. Из собранной рабочей копии Omni выполните

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Измерения декодирования используют предварительно закодированные входные данные.
Фиксируйте версию Node, характер нагрузки и размер вывода при сравнении двух
ревизий.

## Сериализация и восстановление ошибок {#error-round-trips}

`Error` (и его стандартные подклассы) кодируются встроенным обработчиком
расширения с типом 126 — `name`, `message`, `stack` и любые **собственные**
пользовательские поля полностью сохраняются:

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

Строка стека с серверной стороны сохраняется, что полезно для распределённой
отладки. Обратите внимание, что конструктор сопоставляется с небольшой таблицей
**встроенных** классов ошибок (`Error`, `TypeError`, `RangeError`, `SyntaxError`,
`ReferenceError`, `EvalError`, `URIError`); пользовательский класс
`class FooError extends Error` сохранит свои данные и свойство `.name`, но при
декодировании вернётся как обычный `Error`, а не как `FooError`. У `Serializer`
нет метода `registerError`.

## Буфер SmartBuffer {#smartbuffer}

Внутренний автоматически расширяемый построитель буферов, экспортируемый из
подпути `./smart-buffer`:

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

Предоставляет типизированные методы `writeXxx` / `readXxx` (UInt8/Int8,
16/32-bit BE, 64-bit BE через `long`, float/double), вспомогательные методы
курсора и буфера (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`,
`write`), `toBuffer()`, `getRemainingBuffer()`, а также статические конструкторы
`SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Расширяется автоматически;
предварительное выделение размера не требуется.

## Интерфейс API {#api-surface}

| Экспорт | Назначение |
| --- | --- |
| `encode(value)` | Кодировать одно значение с помощью общего сериализатора по умолчанию. |
| `decode(bytes)` | Прочитать значение или выбросить ошибку декодирования. |
| `tryDecode(bytes)` | Прочитать значение и точное число `bytesConsumed` или вернуть `null`. См. [Чтение сообщения](#safe-decoding--trydecode). |
| `serializer` | Доступ к общему сериализатору и его зарегистрированным расширениям. |
| `Serializer` | Создать независимый реестр кодеков с помощью этого именованного экспорта. |
| `registerCommonTypesFor(instance)` | Зарегистрировать стандартные расширения JavaScript этого пакета в переданном экземпляре. |
| `SmartBuffer` | Собирать или читать последовательности байтов. Импортируется из `@omnitron-dev/msgpack/smart-buffer`. |

## Где используется в стеке {#where-its-used-in-the-stack}

Пакетный сериализатор Netron в Titan и браузерный клиент Netron настраивают по
экземпляру `Serializer` с кодеками, которые разделяют взаимодействующие узлы.
Пакетный уровень также определяет ссылки на сервисы и типизированные ошибки.
[Сериализация Netron](../titan/netron/serialization.md)

## Совместимость протокола {#spec-compliance}

Обычные объекты кодируют свои собственные перечисляемые строковые ключи: до 15 пар
используют `fixmap`, от 16 до 65 535 — `map16`, а более крупные объекты — `map32`.
Двунаправленные тесты с `@msgpack/msgpack` охватывают 65 535, 65 536 и 70 000 пар.
[Форматы map в MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript `Map` использует расширение 124 и сохраняет типы своих ключей. Узлам,
использующим другую реализацию, потребуются совместимые кодеки для значений
расширений Omnitron.

## Когда использовать вместо JSON {#when-to-use-vs-json}

| Используйте MessagePack | Используйте JSON |
| --------------- | -------- |
| RPC, где типы должны сохраняться при передаче в обе стороны | HTTP API, удобные для отладки в браузере |
| Хранилища, где важен размер данных | Файлы конфигурации |
| Полезные нагрузки с преобладанием бинарных данных | Человекочитаемые журналы |
| Межъязыковое взаимодействие с сохранением структуры | Веб-стандарты (REST, GraphQL) |

Для самого Omnitron: MessagePack для сетевой передачи, JSON для конфигурации и
визуальной проверки человеком.

## Смотрите также {#see-also}

- [Транспорты Netron](../frontend/netron/transports.md) — использует этот пакет как формат передачи по умолчанию
- [common](./common.md) — родственная утилита
- [eventemitter](./eventemitter.md) — используется совместно в titan-events
