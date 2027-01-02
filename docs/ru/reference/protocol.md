---
id: "ru/reference/protocol"
slug: "/ru/docs/reference/protocol"
title: "Протокол и HTTP-примитивы"
description: "Общие сетевые контракты и HTTP-механизмы, используемые сервером и браузерными клиентами."
locale: "ru"
canonicalId: "reference/protocol"
canonicalSha256: "24f0ed378fda1819"
---

# Протокол и HTTP-примитивы {#protocol-and-http-primitives}

Два пакета содержат определения, общие для Titan и браузерного клиента.
Большинство приложений используют более высокоуровневые API
[сервера](../titan/netron.md) и [клиента](../frontend/netron/browser.md).
Эти пакеты важны при создании адаптера, проверке сетевого
контракта или диагностике совместимости.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Семейство экспортов | Назначение |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Типизированные контракты сервисов из единого источника истины, общие для `@Service(...)`, `netron-browser` и `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерация идентификаторов и их ограничение в сетевом протоколе |
| `Definition`, `Reference` | Определения сервисов и удалённые ссылки |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Общие типы описания сервисов |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Создание пакетов, коды операций и типы потоков |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Явные имена сетевых задач, общие для Titan и браузерных узлов, чтобы минифицированные сборки сохраняли имена маршрутизации |
| `RemoteSubscriptions` | Общий координатор подписок на уровне соединения, используемый серверным `RemotePeer` в Titan и браузерным `WebSocketPeer`: объединяет параллельных слушателей в один удалённый вызов `subscribe`, подтверждает входящие пакеты `emit`, поступающие до принятия подписки, и ставит в очередь до `1000` ожидающих событий (`maxQueued`) для упорядоченного воспроизведения, отбрасывает события из очереди при отказе, направляет ошибки воспроизведения в `onReplayError`, а также очищает и отклоняет ожидающие операции при разрыве соединения |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Таксономия ошибок, декодирование HTTP-ответов с ошибками и вспомогательные функции задержки `Retry-After`, общие для обеих сторон |
| `TitanError`, `AggregateError`, `ErrorPool` | Структурированные сбои (`TitanError.responseStatus` хранит исходный HTTP-статус транспорта отдельно от сопоставленного `httpStatus` и исключается из сетевых конвертов RPC) |
| `createError`, `ensureError`, `isErrorCode` | Создание ошибок и сужение типов |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Классификация для вызывающих сторон и транспортов |
| `getErrorName`, `getDefaultMessage` | Стабильные имена и описания по умолчанию |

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
констант: определения сервисов, форматы пакетов и иерархия ошибок
также являются общими. Точный список экспортов в текущем дереве
исходного кода смотрите в [индексе API](./api-index.mdx).

Совместимый пакет не подтверждает аутентификацию и не проверяет
полезную нагрузку бизнес-логики. Оставляйте эти задачи в их документированных границах.
Не присваивайте собственные значения существующему коду операции; обе стороны
должны согласовывать любое расширение протокола.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Экспорт | Зона ответственности |
| --- | --- |
| `HttpCacheManager` | Общая механика HTTP-кэша: `scope` поколения, сменяемый при `clear()`, объединение параллельных запросов (single-flight) с учётом политики в `getShared()` с проверкой активности `canContinue`, `captureEntry()`, вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (с обходом одиночных записей, превышающих лимит) и отсоединение выполняемых запросов при инвалидации |
| `RetryManager` | Повторные попытки и автоматический выключатель со скользящим окном: требует `idempotent: true` для HTTP `429`, а также `408`, `5xx`, сбросов соединений и таймаутов (соблюдая `retryDelayFloorMs` вплоть до `maxDelay` и `2_147_483_647` мс), проверяет границы таймера с помощью `RangeError`, изолирует исключения наблюдателей и ограничивает пробы в полуоткрытом состоянии |
| `QueryBuilder` | Текучая конфигурация запросов: создаёт снимок параметров и клонирует `methodInput` для повторных попыток или обновлений `.background(interval)`, отклоняет сочетание `.optimistic()` + `.background()`, ограничивает область действия `.dedupe(intentId)` по transport/cache-scope/service/method/intent/optimistic (никогда не дедуплицируя оптимистичные записи только по ключу кэша) и применяет `.invalidateOn(tags)` при успехе |
| `ConfigurableProxy` | Текучая конфигурация запросов поверх исполнителя |
| `IHttpRequestExecutor` | Контракт адаптера для выполнения настроенного запроса |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типы запросов, общие для адаптеров |
| `HttpCoreLogger` | Минимальный контракт логирования |

К сопутствующим типам относятся `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` и `QueryOptions` (обратите внимание, что
`QueryOptions.customMiddleware` объявлено в типе, но не реализовано во
время выполнения в `v0.4.47`).
Эта точка входа не экспортирует `RequestBatcher`.

Отдавайте предпочтение [HTTP-интерфейсу браузерного клиента](../frontend/netron/browser.md),
если вы не реализуете собственный исполнитель. Определите ответственность за
инвалидацию кэша, отмену и освобождение ресурсов. Повторяйте запрос с побочными эффектами
только в том случае, если контракт идемпотентности операции это допускает.

## Осознанное обновление сервера и клиента {#upgrade-server-and-client-deliberately}

Фиксируйте версии зависимостей приложения и сохраняйте lockfile. Выполняйте сборку с учётом
целевого контракта, а затем проверяйте реальный вызов и полный цикл обработки ошибки.
Уже развёрнутые клиенты не получают новый контракт при пересборке сервера.
Смотрите разделы [совместимость](./compatibility.md) и
[сериализация](../titan/netron/serialization.md).
