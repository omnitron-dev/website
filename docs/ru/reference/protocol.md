---
id: "ru/reference/protocol"
slug: "/ru/docs/reference/protocol"
title: "Протокол и примитивы HTTP"
description: "Общие сетевые контракты и механизмы HTTP, используемые сервером и браузерными клиентами."
locale: "ru"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Протокол и примитивы HTTP {#protocol-and-http-primitives}

Два пакета содержат определения, общие для Titan и браузерного клиента.
Большинство приложений используют более высокоуровневые API
[сервера](../titan/netron.md) и [клиента](../frontend/netron/browser.md).
Эти пакеты важны при создании адаптера, проверке сетевого контракта
или диагностике совместимости.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Семейство экспортов | Назначение |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерация идентификаторов и их предел в протоколе передачи |
| `Definition`, `Reference` | Определения сервисов и удалённые ссылки |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Общие типы описания сервисов |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Создание пакетов, коды операций и типы потоков |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Таксономия ошибок, общая для обеих сторон |
| `TitanError`, `AggregateError`, `ErrorPool` | Структурированные сбои |
| `createError`, `ensureError`, `isErrorCode` | Создание и сужение типа ошибок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Классификация для вызывающих сторон и транспортов |
| `getErrorName`, `getDefaultMessage` | Стабильные имена и резервные описания |

Пакет не имеет зависимостей времени выполнения. Это не просто набор числовых
констант: определения сервисов, структуры пакетов и иерархия ошибок также
являются общими. Актуальный список экспортов в текущем дереве исходного кода
смотрите в [индексе API](./api-index.mdx).

Совместимый пакет не устанавливает аутентификацию и не валидирует
бизнес-нагрузку. Оставляйте эти задачи на их задокументированных границах.
Не присваивайте собственные значения существующему коду операции; любое
расширение протокола должно быть согласовано обеими сторонами.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Экспорт | Зона ответственности |
| --- | --- |
| `HttpCacheManager` | Общие механизмы кэширования HTTP |
| `RetryManager` | Повторные попытки и поведение circuit breaker |
| `QueryBuilder` | Конфигурация запросов |
| `ConfigurableProxy` | Fluent-конфигурация запросов поверх исполнителя |
| `IHttpRequestExecutor` | Контракт адаптера для выполнения настроенного запроса |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типы запросов, общие для адаптеров |
| `HttpCoreLogger` | Минимальный контракт логирования |

К сопутствующим типам относятся `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` и `QueryOptions`.
Эта точка входа не экспортирует `RequestBatcher`.

Используйте [HTTP-интерфейс браузерного клиента](../frontend/netron/browser.md),
если только вы не реализуете собственный исполнитель. Определите владение для
инвалидации кэша, отмены и освобождения ресурсов. Повторяйте запрос с
побочными эффектами только тогда, когда это допускает контракт идемпотентности
операции.

## Осознанно обновляйте сервер и клиент {#upgrade-server-and-client-deliberately}

Фиксируйте зависимости приложения и сохраняйте lockfile. Компилируйте проект
под целевой контракт, затем проверьте реальный вызов и полный цикл обработки
ошибки. Уже развёрнутые клиенты не получают новый контракт при пересборке
сервера. См. [совместимость](./compatibility.md) и
[сериализацию](../titan/netron/serialization.md).
