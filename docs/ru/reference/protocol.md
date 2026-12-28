---
id: "ru/reference/protocol"
slug: "/ru/docs/reference/protocol"
title: "Протокол и HTTP-примитивы"
description: "Общие сетевые контракты и HTTP-механизмы, используемые сервером и браузерными клиентами."
locale: "ru"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Протокол и HTTP-примитивы {#protocol-and-http-primitives}

Два пакета содержат определения, общие для Titan и браузерного клиента.
Большинство приложений используют более высокоуровневые API
[сервера](../titan/netron.md) и [клиента](../frontend/netron/browser.md).
Эти пакеты важны при создании адаптера, анализе сетевого контракта
или диагностике совместимости.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Группа экспортов | Назначение |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Единый источник истины для типизированных контрактов сервисов, общий для `@Service(...)`, `netron-browser` и `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерация идентификаторов и их сетевое ограничение |
| `Definition`, `Reference` | Определения сервисов и удалённые ссылки |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Общие типы описания сервисов |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Формирование пакетов, коды операций и виды потоков |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Таксономия ошибок и декодирование HTTP-ответов с ошибками, общие для обеих сторон |
| `TitanError`, `AggregateError`, `ErrorPool` | Структурированные сбои |
| `createError`, `ensureError`, `isErrorCode` | Создание и сужение типов ошибок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Классификация для вызывающих сторон и транспортов |
| `getErrorName`, `getDefaultMessage` | Стабильные имена и резервные описания |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Пакет не имеет зависимостей времени выполнения. Это не просто набор числовых
констант: определения сервисов, структуры пакетов и иерархия ошибок также
являются общими. Точный список экспортов в текущем дереве исходного кода
смотрите в [указателе API](./api-index.mdx).

Совместимый пакет не обеспечивает аутентификацию и не валидирует
полезную нагрузку бизнес-логики. Удерживайте эти задачи на их задокументированных границах.
Не назначайте собственные значения существующему коду операции; любое расширение
протокола должно быть согласовано обеими сторонами.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Экспорт | Зона ответственности |
| --- | --- |
| `HttpCacheManager` | Общие механизмы HTTP-кэша |
| `RetryManager` | Повторные попытки и поведение автоматического выключателя (circuit breaker) |
| `QueryBuilder` | Конфигурация запросов |
| `ConfigurableProxy` | Текучая конфигурация запросов поверх исполнителя |
| `IHttpRequestExecutor` | Контракт адаптера для выполнения настроенного запроса |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типы запросов, общие для адаптеров |
| `HttpCoreLogger` | Минимальный контракт логирования |

Сопутствующие типы включают `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` и `QueryOptions`.
Эта точка входа не экспортирует `RequestBatcher`.

Используйте [HTTP-интерфейс браузерного клиента](../frontend/netron/browser.md),
если вы не реализуете собственный исполнитель. Определите ответственность за
инвалидацию кэша, отмену и освобождение ресурсов. Повторяйте запрос с побочными
эффектами только тогда, когда это допускается контрактом идемпотентности операции.

## Обновляйте сервер и клиент осознанно {#upgrade-server-and-client-deliberately}

Фиксируйте зависимости приложения и сохраняйте lock-файл. Выполните компиляцию
с целевым контрактом, затем проверьте реальный вызов и полный цикл обработки ошибки.
Уже развёрнутые клиенты не получают новый контракт при пересборке сервера.
См. [совместимость](./compatibility.md) и
[сериализацию](../titan/netron/serialization.md).
