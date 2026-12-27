---
id: "uk/reference/protocol"
slug: "/uk/docs/reference/protocol"
title: "Протокол та HTTP-примітиви"
description: "Спільні мережеві контракти та HTTP-механізми, які використовують сервер і браузерні клієнти."
locale: "uk"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Протокол та HTTP-примітиви {#protocol-and-http-primitives}

Два пакети містять визначення, спільні для Titan і браузерного клієнта.
Більшість застосунків використовують високорівневі API
[сервера](../titan/netron.md) та [клієнта](../frontend/netron/browser.md).
Ці пакети важливі під час створення адаптера, перевірки мережевого
контракту або діагностики сумісності.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Група експортів | Призначення |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерація ідентифікаторів і їхнє мережеве обмеження |
| `Definition`, `Reference` | Визначення сервісів і віддалені посилання |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Спільні типи опису сервісів |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Побудова пакетів, коди операцій і типи потоків |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Таксономія помилок, спільна для обох сторін |
| `TitanError`, `AggregateError`, `ErrorPool` | Структуровані збої |
| `createError`, `ensureError`, `isErrorCode` | Створення та звуження типів помилок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Класифікація для сторін виклику та транспортів |
| `getErrorName`, `getDefaultMessage` | Стабільні назви й резервні описи |

Пакет не має залежностей часу виконання. Це більше, ніж набір числових
констант: визначення сервісів, структури пакетів та ієрархія помилок також
є спільними. Точні експорти в поточному дереві вихідного коду дивіться
в [індексі API](./api-index.mdx).

Сумісний пакет не підтверджує автентифікацію й не валідує
бізнес-навантаження. Залишайте ці завдання на задокументованих для них
межах. Не призначайте власних значень наявному коду операції; обидві
сторони мають узгоджувати будь-яке розширення протоколу.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Експорт | Відповідальність |
| --- | --- |
| `HttpCacheManager` | Спільна механіка HTTP-кешу |
| `RetryManager` | Повторні спроби та поведінка автоматичного вимикача |
| `QueryBuilder` | Налаштування запитів |
| `ConfigurableProxy` | Плавне налаштування запитів навколо виконавця |
| `IHttpRequestExecutor` | Контракт адаптера для виконання налаштованого запиту |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типи запитів, спільні для адаптерів |
| `HttpCoreLogger` | Мінімальний контракт журналювання |

Серед супутніх типів — `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` і `QueryOptions`.
Ця точка входу не експортує `RequestBatcher`.

Віддавайте перевагу [HTTP-інтерфейсу браузерного клієнта](../frontend/netron/browser.md),
якщо ви не реалізуєте виконавець. Визначте відповідальність за
інвалідацію кешу, скасування та звільнення ресурсів. Повторюйте запит
із побічними ефектами лише тоді, коли це дозволяє контракт
ідемпотентності операції.

## Усвідомлено оновлюйте сервер і клієнт {#upgrade-server-and-client-deliberately}

Фіксуйте залежності застосунку та зберігайте lockfile. Виконуйте
компіляцію проти потрібного контракту, а потім перевіряйте реальний
виклик і повний цикл обробки помилки. Уже розгорнуті клієнти не
отримують новий контракт під час повторної збірки сервера. Дивіться
[сумісність](./compatibility.md) і
[серіалізацію](../titan/netron/serialization.md).
