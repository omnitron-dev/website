---
id: "ru/reference/protocol"
slug: "/ru/docs/reference/protocol"
title: "Протокол и HTTP-примитивы"
description: "Общие сетевые контракты и HTTP-механизмы, используемые серверными и браузерными клиентами."
locale: "ru"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Протокол и HTTP-примитивы {#protocol-and-http-primitives}

Два пакета содержат определения, общие для Titan и браузерного клиента.
Большинство приложений используют более высокоуровневые API
[сервера](../titan/netron.md) и [клиента](../frontend/netron/browser.md).
Эти пакеты важны при создании адаптера, изучении сетевого контракта
или диагностике совместимости.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Группа экспортов | Назначение |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Типизированные контракты сервисов из единого источника истины, общие для `@Service(...)`, `netron-browser` и `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерация идентификаторов и их сетевое ограничение |
| `Definition`, `Reference` | Определения сервисов и удалённые ссылки |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Общие типы описания сервисов |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Формирование пакетов, коды операций и виды потоков |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Таксономия ошибок, декодирование HTTP-ответов с ошибками и вспомогательные функции задержки `Retry-After`, общие для обеих сторон |
| `TitanError`, `AggregateError`, `ErrorPool` | Структурированные сбои (`TitanError.responseStatus` сохраняет исходный транспортный HTTP-статус отдельно от сопоставленного `httpStatus` и исключается из сетевых RPC-конвертов) |
| `createError`, `ensureError`, `isErrorCode` | Создание ошибок и сужение их типов |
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

У пакета нет зависимостей времени выполнения. Это не просто набор
числовых констант: определения сервисов, структуры пакетов и иерархия
ошибок также являются общими. Точный список экспортов в текущем дереве
исходного кода смотрите в [индексе API](./api-index.mdx).

Совместимый пакет сам по себе не обеспечивает аутентификацию и не
валидирует бизнес-данные. Удерживайте эти задачи на их задокументированных
границах. Не назначайте собственные значения существующим кодам операций;
любое расширение протокола должно быть согласовано обеими сторонами.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Экспорт | Зона ответственности |
| --- | --- |
| `HttpCacheManager` | Общая механика HTTP-кэша: ротация `scope` поколения при `clear()`, объединение параллельных однотипных запросов (single-flight coalescing) в `getShared()` с проверкой соответствия политики и защитой живости `canContinue`, `captureEntry()`, вытеснение в порядке записи по `maxEntries` + `maxSizeBytes` (с обходом одиночных записей сверх лимита) и отсоединение выполняемых запросов при инвалидации |
| `RetryManager` | Повторные попытки и автоматический выключатель (circuit breaker) со скользящим окном: требует `idempotent: true` для HTTP `429`, а также `408`, `5xx`, сбросов соединения и таймаутов (учитывая `retryDelayFloorMs` вплоть до `maxDelay` и `2_147_483_647` мс), валидирует границы таймеров с выбросом `RangeError`, изолирует исключения наблюдателей и разграничивает полуоткрытые (half-open) проверки |
| `QueryBuilder` | Цепочечная настройка запросов: создаёт снимок параметров и клонирует `methodInput` для повторных попыток или фоновых обновлений `.background(interval)`, отклоняет сочетание `.optimistic()` + `.background()`, ограничивает область `.dedupe(intentId)` по transport/cache-scope/service/method/intent/optimistic (никогда не дедуплицируя оптимистичные записи только по ключу кэша) и применяет `.invalidateOn(tags)` при успехе |
| `ConfigurableProxy` | Цепочечная настройка запросов вокруг исполнителя |
| `IHttpRequestExecutor` | Контракт адаптера для выполнения настроенного запроса |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типы запросов, общие для адаптеров |
| `HttpCoreLogger` | Минимальный контракт логирования |

К сопутствующим типам относятся `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` и `QueryOptions`.
Эта точка входа не экспортирует `RequestBatcher`.

Используйте [HTTP-интерфейс браузерного клиента](../frontend/netron/browser.md),
если вы не реализуете собственный исполнитель. Определите ответственность за
инвалидацию кэша, отмену и освобождение ресурсов. Повторяйте запросы с
побочными эффектами только тогда, когда это допускается контрактом
идемпотентности операции.

## Обновляйте сервер и клиент осознанно {#upgrade-server-and-client-deliberately}

Фиксируйте версии зависимостей приложения и сохраняйте lock-файл. Выполняйте
сборку с целевым контрактом, затем проверяйте реальный вызов и полный цикл
обработки ошибки. Уже развёрнутые клиенты не получают новый контракт при
пересборке сервера. См. разделы [совместимость](./compatibility.md) и
[сериализация](../titan/netron/serialization.md).
