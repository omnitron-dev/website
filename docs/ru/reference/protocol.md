---
id: "ru/reference/protocol"
slug: "/ru/docs/reference/protocol"
title: "Протокол и HTTP-примитивы"
description: "Общие сетевые контракты и HTTP-механизмы, используемые сервером и браузерными клиентами."
locale: "ru"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Протокол и HTTP-примитивы {#protocol-and-http-primitives}

Два пакета содержат определения, которые совместно используют Titan и браузерный клиент.
Большинство приложений работают через более высокоуровневые API
[сервера](../titan/netron.md) и [клиента](../frontend/netron/browser.md). Эти пакеты важны при создании адаптера, проверке сетевого контракта или диагностике совместимости.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Семейство экспортов | Назначение |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Единый источник истины для типизированных контрактов сервисов, разделяемый между `@Service(...)`, `netron-browser` и `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерация идентификаторов и их предельное значение на уровне протокола |
| `Definition`, `Reference` | Определения сервисов и удалённые ссылки |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Общие типы описания сервисов |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Конструирование пакетов, коды операций и виды потоков |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Явные сетевые имена задач, общие для Titan и браузерных узлов, чтобы минифицированные сборки сохраняли имена маршрутизации |
| `RemoteSubscriptions` | Общий координатор подписок на соединение, используемый `RemotePeer` в Titan и `WebSocketPeer` в браузере: объединяет одновременных слушателей в один удалённый запрос `subscribe`, подтверждает входящие пакеты `emit`, прибывшие до принятия подписки, и ставит в очередь до `1000` ожидающих событий (`maxQueued`) для упорядоченного воспроизведения, отбрасывает события из очереди при отказе, передаёт ошибки воспроизведения в `onReplayError`, а при разрыве соединения очищает и отклоняет незавершённые операции |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Таксономия ошибок, декодирование HTTP-ответов об ошибках и вспомогательные функции задержки `Retry-After`, общие для обеих сторон |
| `TitanError`, `AggregateError`, `ErrorPool` | Структурированные сбои (`TitanError.responseStatus` сохраняет исходный HTTP-статус транспорта отдельно от сопоставленного `httpStatus` и исключается из сетевых конвертов RPC) |
| `createError`, `ensureError`, `isErrorCode` | Конструирование и сужение типов ошибок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Классификация для вызывающей стороны и транспортов |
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

У пакета нет зависимостей времени выполнения. Это не просто набор числовых
констант: определения сервисов, форматы пакетов и иерархия ошибок также
являются общими. Точный список экспортов в текущем дереве исходников
смотрите в [индексе API](./api-index.mdx).

Совместимый пакет сам по себе не подтверждает аутентификацию и не валидирует
бизнес-данные. Удерживайте эти задачи на их задокументированных границах.
Не назначайте собственные значения существующим кодам операций; любое
расширение протокола должно быть согласовано обеими сторонами.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Экспорт | Зона ответственности |
| --- | --- |
| `HttpCacheManager` | Общая механика HTTP-кэша: поколение `scope`, сменяемое при вызове `clear()`, объединение одновременных запросов в полёте (`getShared()`) при совпадении политик с проверкой живости `canContinue`, метод `captureEntry()`, вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (с обходом одиночных записей, превышающих лимит) и отсоединение при инвалидации во время выполнения запроса |
| `RetryManager` | Повторы и автоматический выключатель (circuit breaker) со скользящим окном: требует `idempotent: true` для HTTP `429`, а также `408`, `5xx`, сбросов соединения и таймаутов (учитывая `retryDelayFloorMs` вплоть до `maxDelay` и `2_147_483_647` мс), проверяет границы таймеров с помощью `RangeError`, изолирует исключения наблюдателей и ограничивает пробные запросы в полуоткрытом состоянии |
| `QueryBuilder` | Текучая (fluent) настройка запросов: делает снимок параметров и клонирует `methodInput` для повторов или обновлений `.background(interval)`, запрещает совместное использование `.optimistic()` и `.background()`, ограничивает область `.dedupe(intentId)` по транспорту/области кэша/сервису/методу/намерению/оптимистичному режиму (никогда не дедуплицируя оптимистичные записи только по ключу кэша) и применяет `.invalidateOn(tags)` при успехе |
| `ConfigurableProxy` | Текучая настройка запросов вокруг исполнителя |
| `IHttpRequestExecutor` | Контракт адаптера для выполнения настроенного запроса |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типы запросов, разделяемые адаптерами |
| `HttpCoreLogger` | Минимальный контракт логирования |

Сопутствующие типы включают `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` и `QueryOptions`.
Эта точка входа не экспортирует `RequestBatcher`.

Отдавайте предпочтение [HTTP-интерфейсу браузерного клиента](../frontend/netron/browser.md),
если только вы не реализуете собственный исполнитель. Определите ответственность за
инвалидацию кэша, отмену и освобождение ресурсов. Повторяйте запрос с побочными
эффектами только тогда, когда это допускает контракт идемпотентности операции.

## Осознанно обновляйте сервер и клиент {#upgrade-server-and-client-deliberately}

Фиксируйте зависимости приложения и сохраняйте lockfile. Выполните компиляцию с
целевым контрактом, затем проверьте реальный вызов и полный цикл обработки ошибки.
Уже развёрнутые клиенты не получают новый контракт при пересборке сервера.
См. разделы [Совместимость](./compatibility.md) и
[Сериализация](../titan/netron/serialization.md).
