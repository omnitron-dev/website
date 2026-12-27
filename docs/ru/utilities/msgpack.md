---
sidebar_position: 5
id: "ru/utilities/msgpack"
slug: "/ru/docs/utilities/msgpack"
title: "Пакет msgpack"
description: "Кодируйте бинарные значения RPC, регистрируйте типы JavaScript и читайте фреймы MessagePack."
locale: "ru"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron использует этот пакет для кодирования аргументов и результатов RPC.
Сериализатор по умолчанию обрабатывает обычные данные и предоставляет кодеки
расширений для таких значений JavaScript, как `Date`, `Map`, `Set` и `BigInt`.

## Выбор формата передачи {#why-messagepack-not-json}

Используйте MessagePack, когда удалённый узел ожидает бинарные данные или оба
узла используют общие кодеки расширений. JSON удобен для человекочитаемой
конфигурации, журналов и HTTP-клиентов. При взаимодействии между разными
языками заранее согласуйте с другой стороной представление дат, целых чисел и
значений расширений.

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

| Тип | ID расширения | Примечания |
| --- | ------------- | ---------- |
| `Error` (вкл. подклассы) | 126 | name + stack + message + собственные пользовательские поля |
| `Date` | 125 | uint64 мс от начала эпохи |
| `Map<K, V>` | 124 | Ключами может быть любой кодируемый тип |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Исходный шаблон + флаги |
| `BigInt` | 120 | Произвольная точность (кодируется как строка) |
| `Long` | 119 | 64-битные целые числа через библиотеку `long` |
| `Buffer` | бинарный формат | Бинарный ввод для кодировщика. Декодер также читает закодированные байты из представления `Uint8Array`. |

Они регистрируются функцией `registerCommonTypesFor()` в экземпляре
`serializer` по умолчанию во время импорта, поэтому `encode`/`decode`
поддерживают их «из коробки».

## Пользовательские расширения {#custom-extensions}

Зарегистрируйте собственный тип в `Serializer` с уникальным идентификатором.
Для пользовательских типов используются значения **1–99** (100–109
зарезервированы для Netron, 110–118 — для внутренних типов, 119–126 — для
перечисленных выше встроенных типов; допустимый диапазон — 0–127). Функция
обратного вызова `encode` **записывает данные в переданный буфер**, а `decode`
читает из него:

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

Чистый экземпляр `new Serializer()` изначально пуст — вызовите
`registerCommonTypesFor`, если вам также нужны нативные типы. Получателю
требуется такая же регистрация для корректного декодирования типа.

## Чтение сообщения {#safe-decoding--trydecode}

`tryDecode` читает первое значение и возвращает `{ value, bytesConsumed }`, где
`bytesConsumed` — точная длина этого закодированного значения в байтах. Функция
возвращает `null` при неполных входных данных или ошибке декодирования.
Используйте `decode`, если вам нужно выбрасывание исключения для завершённого
фрейма. Вызывающий код владеет входным буфером между вызовами и может отделить
оставшиеся байты с помощью `subarray(message.bytesConsumed)`. В этом примере
используются два полных сообщения, чтобы наглядно показать границу между ними.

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

Вспомогательные функции верхнего уровня `decode` и `tryDecode` также учитывают
текущее смещение чтения `SmartBuffer`. Используйте `serializer.decode(cursor)`,
если хотите сдвигать курсор `SmartBuffer` на месте по мере чтения.

## Измерение производительности {#performance}

Проводите тестирование производительности для тех полезных нагрузок и среды
выполнения, которые вы развёртываете. Короткий RPC-запрос, большая коллекция и
зарегистрированное расширение задействуют разные ветви кода. Пакет сравнивает
кодирование и декодирование по отдельности. Из собранной рабочей копии Omni
выполните

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Измерения декодирования используют предварительно закодированные входные данные.
Фиксируйте версию Node, характер нагрузки и размер результата при сравнении
двух ревизий.

## Передача ошибок {#error-round-trips}

`Error` (и его стандартные подклассы) кодируются встроенным обработчиком типа
расширения 126 — сохраняются `name`, `message`, `stack` и любые
пользовательские **собственные** поля:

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

Строка стека вызовов со стороны сервера сохраняется — это полезно для
распределённой отладки. Обратите внимание, что конструктор сопоставляется с
небольшой таблицей **встроенных** классов ошибок (`Error`, `TypeError`,
`RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`);
пользовательский класс `class FooError extends Error` сохраняет при передаче
туда и обратно свои данные и `.name`, но декодируется обратно как обычный
`Error`, а не как `FooError`. У `Serializer` нет метода `registerError`.

## SmartBuffer {#smartbuffer}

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
16/32-разрядные BE, 64-разрядные BE через `long`, float/double), а также
`toBuffer()`, `getRemainingBuffer()` и статические конструкторы
`SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Расширяется автоматически;
предварительный расчёт размера не требуется.

## Программный интерфейс {#api-surface}

| Экспорт | Назначение |
| --- | --- |
| `encode(value)` | Закодировать одно значение общим сериализатором по умолчанию. |
| `decode(bytes)` | Прочитать значение или выбросить ошибку декодирования. |
| `tryDecode(bytes)` | Прочитать значение и точное число `bytesConsumed` или вернуть `null`. См. [Чтение сообщения](#safe-decoding--trydecode). |
| `serializer` | Получить доступ к общему сериализатору и зарегистрированным в нём расширениям. |
| `Serializer` | Создать независимый реестр кодеков с помощью этого именованного экспорта. |
| `registerCommonTypesFor(instance)` | Зарегистрировать стандартные расширения JavaScript из пакета в переданном экземпляре. |
| `SmartBuffer` | Создавать или читать последовательности байтов. Импортируется из `@omnitron-dev/msgpack/smart-buffer`. |

## Где используется в стеке {#where-its-used-in-the-stack}

Сериализатор пакетов Netron в Titan и браузерный клиент Netron настраивают по
экземпляру `Serializer` с кодеками, общими для взаимодействующих узлов.
Пакетный уровень также определяет ссылки на сервисы и типизированные ошибки.
[Сериализация Netron](../titan/netron/serialization.md)

## Совместимость протокола {#spec-compliance}

Обычные объекты кодируют свои собственные перечисляемые строковые ключи: до 15
пар используют `fixmap`, от 16 до 65 535 — `map16`, а более крупные объекты —
`map32`. Двунаправленные тесты с `@msgpack/msgpack` покрывают 65 535, 65 536 и
70 000 пар. [Форматы отображений MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

JavaScript-структура `Map` использует расширение 124 и сохраняет типы своих
ключей. Узлам на другой реализации потребуются совместимые кодеки для значений
расширений Omnitron.

## Когда выбрать вместо JSON {#when-to-use-vs-json}

| Используйте MessagePack | Используйте JSON |
| ----------------------- | ---------------- |
| RPC, где типы должны сохраняться при передаче туда и обратно | HTTP API, удобные для отладки в браузере |
| Хранилище, где важен размер | Файлы конфигурации |
| Полезная нагрузка с преобладанием бинарных данных | Человекочитаемые журналы |
| Межъязыковое взаимодействие с сохранением структуры | Веб-стандарты (REST, GraphQL) |

В самом Omnitron: MessagePack применяется для передачи по сети, а JSON — для
конфигурации и инспектирования человеком.

## Смотрите также {#see-also}

- [Транспорты Netron](../frontend/netron/transports.md) — использует этот пакет как формат передачи по умолчанию
- [common](./common.md) — родственная утилита
- [eventemitter](./eventemitter.md) — используется совместно в titan-events
