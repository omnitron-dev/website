---
sidebar_position: 5
id: "ru/utilities/msgpack"
slug: "/ru/docs/utilities/msgpack"
title: "Пакет msgpack"
description: "Кодирование бинарных значений RPC, регистрация типов JavaScript и чтение фреймов MessagePack."
locale: "ru"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron использует этот пакет для кодирования аргументов и результатов RPC. Сериализатор по умолчанию обрабатывает обычные данные и предоставляет кодеки расширений для значений JavaScript, таких как `Date`, `Map`, `Set` и `BigInt`.

## Выбор сетевого формата {#why-messagepack-not-json}

Используйте MessagePack, когда удалённый узел ожидает бинарную полезную нагрузку или оба узла используют общие кодеки расширений. JSON удобен для человекочитаемой конфигурации, логов и HTTP-клиентов. При взаимодействии между разными языками программирования согласуйте представление дат, целых чисел и значений расширений с другой стороной.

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
| `Error` (вкл. подклассы) | 126 | name + stack + message + пользовательские собственные поля |
| `Date` | 125 | uint64 мс от начала эпохи |
| `Map<K, V>` | 124 | Ключами могут быть любые кодируемые типы |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Исходный шаблон + флаги |
| `BigInt` | 120 | Произвольная точность (кодируется как строка) |
| `Long` | 119 | 64-битные целые числа через библиотеку `long` |
| `Buffer` | формат bin | Бинарные входные данные для кодировщика. Декодер также читает закодированные байты из представления `Uint8Array`. |

Регистрируются функцией `registerCommonTypesFor()` в экземпляре `serializer` по умолчанию во время импорта, поэтому `encode`/`decode` поддерживают их из коробки.

## Пользовательские расширения {#custom-extensions}

Зарегистрируйте собственный тип в `Serializer` с уникальным идентификатором. Пользовательские типы используют диапазон **1–99** (100–109 зарезервированы для Netron, 110–118 — для внутренних типов, 119–126 — для перечисленных выше встроенных типов; допустимый диапазон — 0–127). Функция обратного вызова `encode` **записывает данные в переданный буфер**, а `decode` читает из него:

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

Пустой `new Serializer()` изначально не содержит расширений — вызовите `registerCommonTypesFor`, если вам также нужны нативные типы. Для корректного декодирования типа на стороне получателя требуется такая же регистрация.

## Чтение сообщения {#safe-decoding--trydecode}

`tryDecode` читает первое значение. Функция возвращает `null` при неполных входных данных и при ошибке декодирования. Используйте `decode`, если вам нужно получить ошибку для полного фрейма. Вызывающий код владеет входным буфером между вызовами.

В ветке `main` поле `bytesConsumed` содержит длину первого закодированного значения. Вызывающий код может сохранить оставшиеся байты для следующего чтения. В этом примере используются два полных сообщения, чтобы граница между ними была наглядно видна.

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

В версии npm `0.4.12` передавайте в `tryDecode` по одному полному фрейму за раз. Этот релиз возвращает длину переданного буфера. В ветке `main` вспомогательные функции верхнего уровня также учитывают текущее смещение чтения `SmartBuffer`. Используйте `serializer.decode(cursor)`, чтобы перемещать курсор по мере чтения.

## Измерение производительности {#performance}

Проводите замеры производительности для той полезной нагрузки и среды выполнения, которые вы используете при развёртывании. Короткий RPC-запрос, большая коллекция и зарегистрированное расширение задействуют разные ветки кода. Пакет сравнивает кодирование и декодирование по отдельности. Из собранной рабочей копии Omni выполните:

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Замеры декодирования в ветке `main` используют предварительно закодированные входные данные. При сравнении двух ревизий фиксируйте версию Node, характер нагрузки и размер выходных данных.

## Сквозная передача ошибок {#error-round-trips}

`Error` (и его стандартные подклассы) кодируется встроенным обработчиком типа расширения 126 — сохраняются `name`, `message`, `stack` и любые пользовательские **собственные** поля:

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

Строка стека вызовов со стороны сервера сохраняется — это полезно для распределённой отладки. Обратите внимание, что конструктор сопоставляется с небольшой таблицей **встроенных** классов ошибок (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); пользовательский класс `class FooError extends Error` при передаче сохраняет свои данные и свойство `.name`, но декодируется обратно как обычный `Error`, а не как `FooError`. Метода `registerError` в `Serializer` нет.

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

Предоставляет типизированные методы `writeXxx` / `readXxx` (UInt8/Int8, 16/32-бит BE, 64-бит BE через `long`, float/double), а также `toBuffer()`, `getRemainingBuffer()` и статические конструкторы `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Буфер расширяется автоматически; задавать размер заранее не требуется.

## Состав API {#api-surface}

| Экспорт | Назначение |
| --- | --- |
| `encode(value)` | Кодирование одного значения с помощью общего сериализатора по умолчанию. |
| `decode(bytes)` | Чтение значения или выброс исключения при ошибке декодирования. |
| `tryDecode(bytes)` | Чтение значения и количества использованных байт или возврат `null`. Подробности о разбиении на фреймы для конкретных релизов см. в разделе [Чтение сообщения](#safe-decoding--trydecode). |
| `serializer` | Доступ к общему сериализатору и зарегистрированным в нём расширениям. |
| `Serializer` | Создание независимого реестра кодеков с помощью этого именованного экспорта. |
| `registerCommonTypesFor(instance)` | Регистрация общих расширений JavaScript этого пакета в экземпляре. |
| `SmartBuffer` | Сборка или чтение последовательностей байтов. Импортируется из `@omnitron-dev/msgpack/smart-buffer`. |

## Где используется в стеке {#where-its-used-in-the-stack}

Пакетный сериализатор Netron в Titan и браузерный клиент Netron настраивают `Serializer` с кодеками, общими для взаимодействующих узлов. Пакетный уровень также определяет ссылки на сервисы и типизированные ошибки. [Сериализация Netron](../titan/netron/serialization.md)

## Совместимость сетевого формата {#spec-compliance}

Обычные объекты кодируют свои собственные перечисляемые строковые ключи. В ветке `main` до 15 пар используют `fixmap`, от 16 до 65 535 — `map16`, а более крупные объекты — `map32`. Двунаправленные тесты с `@msgpack/msgpack` охватывают 65 535, 65 536 и 70 000 пар. Каждому узлу Omnitron, который отправляет или получает map более чем из 65 535 пар, требуется исправление из ветки `main`. [Форматы map в MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Объект `Map` в JavaScript использует расширение 124 и сохраняет типы своих ключей. Узлам, использующим другую реализацию, требуются соответствующие кодеки для значений расширений Omnitron.

## Когда использовать вместо JSON {#when-to-use-vs-json}

| Используйте MessagePack | Используйте JSON |
| ----------------------- | ---------------- |
| RPC, где важно сохранять типы при передаче | HTTP API, удобные для отладки в браузере |
| Хранилище, где критичен размер | Файлы конфигурации |
| Нагрузка с преобладанием бинарных данных | Человекочитаемые логи |
| Межъязыковое взаимодействие с сохранением структуры | Веб-стандарты (REST, GraphQL) |

Для самого Omnitron: MessagePack — для сетевого взаимодействия, JSON — для конфигурации и человекочитаемого представления.

## Смотрите также {#see-also}

- [Транспорты Netron](../frontend/netron/transports.md) — использует этот формат по умолчанию для передачи по сети
- [common](./common.md) — родственная утилита
- [eventemitter](./eventemitter.md) — используется совместно в titan-events
