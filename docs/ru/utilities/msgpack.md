---
sidebar_position: 5
id: "ru/utilities/msgpack"
slug: "/ru/docs/utilities/msgpack"
title: "Пакет msgpack"
description: "Кодирование бинарных значений RPC, регистрация типов JavaScript и чтение фреймов MessagePack."
locale: "ru"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron использует этот пакет для кодирования аргументов и результатов RPC. Сериализатор по умолчанию обрабатывает обычные данные и предоставляет кодеки расширений для таких значений JavaScript, как `Date`, `Map`, `Set` и `BigInt`.

## Выбор сетевого формата {#why-messagepack-not-json}

Используйте MessagePack, когда удалённый узел ожидает бинарную нагрузку или оба узла совместно используют кодеки расширений. JSON удобен для человекочитаемой конфигурации, журналов и HTTP-клиентов. При межъязыковом взаимодействии согласуйте представление дат, целых чисел и значений расширений с другой стороной.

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

В сериализаторе по умолчанию уже зарегистрированы типы расширений, используемые в этом примере.

## Встроенные нативные типы {#built-in-native-types}

| Тип | Идентификатор расширения | Примечания |
| ---- | ------ | ----- |
| `Error` (включая подклассы) | 126 | name + stack + message + собственные пользовательские поля |
| `Date` | 125 | uint64, миллисекунды с начала эпохи Unix |
| `Map<K, V>` | 124 | Ключом может быть любой кодируемый тип |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Исходный шаблон и флаги |
| `BigInt` | 120 | Произвольная точность (кодируется как строка) |
| `Long` | 119 | 64-битные целые числа через библиотеку `long` |
| `Buffer` | формат bin | Бинарные входные данные для кодировщика. Декодер также читает закодированные байты из представления `Uint8Array`. |

Эти типы регистрируются функцией `registerCommonTypesFor()` в `serializer` по умолчанию во время импорта, поэтому `encode` и `decode` поддерживают их «из коробки».

## Пользовательские расширения {#custom-extensions}

Зарегистрируйте собственный тип в `Serializer` с уникальным идентификатором. Для пользовательских типов выделен диапазон **1–99** (100–109 зарезервированы для Netron, 110–118 — для внутренних типов, 119–126 — для перечисленных выше встроенных типов; допустимый диапазон — 0–127). Обратный вызов `encode` **записывает данные в переданный буфер**, а `decode` читает из него:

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

Чистый экземпляр `new Serializer()` изначально пуст — вызовите `registerCommonTypesFor`, если вам также нужны нативные типы. Для значений, требующих проверки пользовательским предикатом вместо конструктора класса, используйте `serializer.registerEncoder(id, check, encode)` в паре с `serializer.registerDecoder(id, decode)`. Обратите внимание: в отличие от `register()`, где `encode(obj, buf)` записывает данные в `SmartBuffer` и возвращает `void`, обратный вызов `encode(obj)` в `registerEncoder` должен **возвращать `Buffer`**, содержащий закодированные байты полезной нагрузки. Для корректного декодирования этого типа у получателя должна быть выполнена та же регистрация.

## Чтение сообщения {#safe-decoding--trydecode}

`tryDecode` считывает первое значение и возвращает `{ value, bytesConsumed }`, где `bytesConsumed` — точная длина этого закодированного значения в байтах. Функция возвращает `null` при неполных входных данных или ошибке декодирования. Используйте `decode`, если вам нужно исключение при ошибке в полном фрейме. Вызывающий код владеет входным буфером между вызовами и может выделить оставшиеся байты с помощью `subarray(message.bytesConsumed)`. В этом примере используются два полных сообщения, чтобы была видна граница между ними.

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

Вспомогательные функции верхнего уровня `decode` и `tryDecode` также учитывают текущее смещение чтения `SmartBuffer`. Используйте `serializer.decode(cursor)`, если хотите сдвигать курсор `SmartBuffer` непосредственно по мере чтения.

## Измерение производительности {#performance}

Проводите бенчмарки на той нагрузке и в той среде выполнения, которые используете в эксплуатации. Короткий RPC-запрос, большая коллекция и зарегистрированное расширение задействуют разные ветки кода. Пакет сравнивает кодирование и декодирование по отдельности. В собранной рабочей копии Omni выполните:

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

При измерении декодирования используются предварительно закодированные входные данные. При сравнении двух ревизий фиксируйте версию Node, характер нагрузки и размер выходных данных.

## Сериализация и восстановление ошибок {#error-round-trips}

`Error` (и его стандартные подклассы) кодируются встроенным обработчиком типа расширения 126 — `name`, `message`, `stack` и любые пользовательские **собственные** поля сохраняются:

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

Строка стека вызовов со стороны сервера сохраняется — это полезно для распределённой отладки. Обратите внимание, что конструктор сопоставляется с небольшой таблицей **встроенных** классов ошибок (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); пользовательский `class FooError extends Error` сохранит при передаче свои данные и `.name`, но декодируется обратно как обычный `Error`, а не как `FooError`. Метода `registerError` у `Serializer` нет.

## SmartBuffer {#smartbuffer}

Внутренний автоматически расширяемый построитель буферов, экспортируемый из подпути `./smart-buffer`:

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

Предоставляет типизированные методы `writeXxx` / `readXxx` (UInt8/Int8, 16/32-разрядные BE, 64-разрядные BE через `long`, float/double), вспомогательные методы для работы с курсором и буфером (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()`, а также статические конструкторы `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Расширяется автоматически; предварительное задание размера не требуется.

## Публичный API {#api-surface}

| Экспорт | Назначение |
| --- | --- |
| `encode(value)` | Закодировать одно значение с помощью общего сериализатора по умолчанию. |
| `decode(bytes)` | Прочитать значение или выбросить ошибку декодирования. |
| `tryDecode(bytes)` | Прочитать значение и точное количество прочитанных байтов `bytesConsumed` либо вернуть `null`. См. [Чтение сообщения](#safe-decoding--trydecode). |
| `serializer` | Доступ к общему сериализатору и его зарегистрированным расширениям. |
| `Serializer` | Именованный экспорт для создания независимого реестра кодеков. |
| `registerCommonTypesFor(instance)` | Зарегистрировать на экземпляре стандартные расширения JavaScript из этого пакета. |
| `SmartBuffer` | Формирование или чтение байтовых последовательностей. Импортируется из `@omnitron-dev/msgpack/smart-buffer`. |

## Где используется в стеке {#where-its-used-in-the-stack}

Сериализатор пакетов Netron в Titan и браузерный клиент Netron настраивают собственные экземпляры `Serializer` с кодеками, общими для взаимодействующих узлов. Пакетный уровень также определяет ссылки на сервисы и типизированные ошибки. [Сериализация в Netron](../titan/netron/serialization.md)

## Совместимость сетевого формата {#spec-compliance}

Обычные объекты кодируют свои собственные перечислимые строковые ключи: до 15 пар используют `fixmap`, от 16 до 65 535 — `map16`, а более крупные объекты — `map32`. Двусторонние тесты с `@msgpack/msgpack` покрывают 65 535, 65 536 и 70 000 пар. [Форматы отображений MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

`Map` в JavaScript использует расширение 124 и сохраняет типы своих ключей. Узлам на другой реализации потребуются совместимые кодеки для значений расширений Omnitron.

## Когда использовать вместо JSON {#when-to-use-vs-json}

| Используйте MessagePack | Используйте JSON |
| --------------- | -------- |
| RPC, где важно сохранение типов при передаче в обе стороны | HTTP API, удобные для отладки в браузере |
| Хранение, где критичен размер | Файлы конфигурации |
| Нагрузка с преобладанием бинарных данных | Человекочитаемые журналы |
| Межъязыковой обмен с сохранением структуры | Веб-стандарты (REST, GraphQL) |

В самом Omnitron используется такое разделение: MessagePack — для сетевого уровня, JSON — для конфигурации и данных, читаемых человеком.

## См. также {#see-also}

- [Транспорты Netron](../frontend/netron/transports.md) — использует этот пакет в качестве сетевого формата по умолчанию
- [common](./common.md) — родственная утилита
- [eventemitter](./eventemitter.md) — используется совместно в titan-events
