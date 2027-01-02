---
id: "uk/reference/protocol"
slug: "/uk/docs/reference/protocol"
title: "Протокол і HTTP-примітиви"
description: "Спільні мережеві контракти та HTTP-механізми, що використовуються сервером і браузерними клієнтами."
locale: "uk"
canonicalId: "reference/protocol"
canonicalSha256: "50882cacf7f5ad0e"
---

# Протокол і HTTP-примітиви {#protocol-and-http-primitives}

Два пакети містять визначення, які спільно використовуються Titan і браузерним клієнтом.
Більшість застосунків використовують високорівневі API
[сервера](../titan/netron.md) та [клієнта](../frontend/netron/browser.md).
Ці пакети важливі під час створення адаптера, перевірки мережевого
контракту або діагностики сумісності.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Сімейство експортів | Призначення |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Єдине джерело істини для типізованих контрактів сервісів, спільне для `@Service(...)`, `netron-browser` і `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерація ідентифікаторів та їхній мережевий ліміт |
| `Definition`, `Reference` | Визначення сервісів і віддалені посилання |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Спільні типи опису сервісів |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Побудова пакетів, коди операцій і типи потоків |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Явні мережеві імена завдань, спільні для Titan і браузерних вузлів, щоб мініфіковані збірки зберігали імена маршрутизації |
| `RemoteSubscriptions` | Спільний координатор підписок для одного з'єднання, який використовується `RemotePeer` у Titan і `WebSocketPeer` у браузері: об'єднує одночасних слухачів в один віддалений виклик `subscribe`, підтверджує вхідні пакети `emit`, що надходять до прийняття, і ставить у чергу до `1000` очікуваних подій (`maxQueued`) для впорядкованого відтворення, відкидає події в черзі у разі відмови, спрямовує помилки відтворення до `onReplayError`, а також очищає/відхиляє очікувані операції під час роз'єднання |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Таксономія помилок, декодування HTTP-відповідей із помилками та допоміжні функції затримки `Retry-After`, спільні для обох сторін |
| `TitanError`, `AggregateError`, `ErrorPool` | Структуровані збої (`TitanError.responseStatus` зберігає необроблений статус HTTP-транспорту окремо від зіставленого `httpStatus` і виключається з мережевих конвертів RPC) |
| `createError`, `ensureError`, `isErrorCode` | Конструювання та звуження типів помилок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Класифікація для викликачів і транспортів |
| `getErrorName`, `getDefaultMessage` | Стабільні імена та резервні описи |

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

Пакет не має залежностей часу виконання. Це більше, ніж набір числових
констант: визначення сервісів, структури пакетів та ієрархія помилок
також є спільними. Перевірте [індекс API](./api-index.mdx), щоб дізнатися
точний перелік експортів у поточному дереві вихідного коду.

Сумісний пакет не встановлює автентифікацію і не валідує
бізнес-дані. Тримайте ці задачі на їхніх задокументованих межах.
Не призначайте приватних значень наявному коду операції; обидва вузли
повинні погодити будь-яке розширення протоколу.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Експорт | Відповідальність |
| --- | --- |
| `HttpCacheManager` | Спільна механіка HTTP-кешу: ротація `scope` покоління під час `clear()`, об'єднання одночасних запитів `getShared()` за збігом політик із перевіркою активності `canContinue`, `captureEntry()`, витіснення за порядком запису `maxEntries` + `maxSizeBytes` (із пропуском окремих записів, що перевищують ліміт) і відокремлення інвалідації під час виконання запиту |
| `RetryManager` | Повторні спроби та автоматичний вимикач із ковзним вікном: вимагає `idempotent: true` для HTTP `429`, а також `408`, `5xx`, скидань і тайм-аутів (дотримуючись `retryDelayFloorMs` до `maxDelay` і `2_147_483_647` мс), перевіряє межі таймерів із `RangeError`, ізолює винятки спостерігачів та ізолює напіввідкриті пробні запити |
| `QueryBuilder` | Плавна конфігурація запитів: робить знімок параметрів і клонує `methodInput` для повторних спроб або оновлень `.background(interval)`, відхиляє поєднання `.optimistic()` + `.background()`, обмежує область дії `.dedupe(intentId)` до транспорту/області кешу/сервісу/методу/наміру/оптимістичного режиму (ніколи не дедуплікуючи оптимістичні записи лише за ключем кешу) і застосовує `.invalidateOn(tags)` у разі успіху |
| `ConfigurableProxy` | Плавна конфігурація запиту навколо виконавця |
| `IHttpRequestExecutor` | Контракт адаптера для виконання налаштованого запиту |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типи запитів, спільні для адаптерів |
| `HttpCoreLogger` | Мінімальний контракт журналювання |

Супутні типи включають `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` і `QueryOptions` (зверніть увагу, що
`QueryOptions.customMiddleware` оголошено в типі, але не реалізовано під час
виконання у `v0.4.51`).
Ця точка входу не експортує `RequestBatcher`.

Надавайте перевагу [HTTP-інтерфейсу браузерного клієнта](../frontend/netron/browser.md),
якщо ви не реалізуєте власний виконавець. Визначте відповідальність за
інвалідацію кешу, скасування та вивільнення ресурсів. Повторюйте запит із
побічними ефектами лише тоді, коли це дозволяє контракт ідемпотентності операції.

## Оновлюйте сервер і клієнт усвідомлено {#upgrade-server-and-client-deliberately}

Закріплюйте залежності застосунку та зберігайте lock-файл. Скомпілюйте проєкт із
передбачуваним контрактом, а потім виконайте реальний виклик і повний цикл
обробки помилки. Уже розгорнуті клієнти не отримують новий контракт після
перебудови сервера. Дивіться [сумісність](./compatibility.md) та
[серіалізацію](../titan/netron/serialization.md).
