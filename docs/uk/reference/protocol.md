---
id: "uk/reference/protocol"
slug: "/uk/docs/reference/protocol"
title: "Протокол і примітиви HTTP"
description: "Спільні мережеві контракти та HTTP-механізми, які використовують серверний і браузерний клієнти."
locale: "uk"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Протокол і примітиви HTTP {#protocol-and-http-primitives}

Два пакети містять визначення, спільні для Titan і браузерного клієнта. Більшість застосунків використовують високорівневі API [сервера](../titan/netron.md) та [клієнта](../frontend/netron/browser.md). Ці пакети важливі під час створення адаптера, перевірки мережевого контракту або діагностики сумісності.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Група експортів | Призначення |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Єдині типізовані контракти сервісів, спільні для `@Service(...)`, `netron-browser` та `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерація ідентифікаторів і їхнє обмеження на рівні протоколу |
| `Definition`, `Reference` | Визначення сервісів і віддалені посилання |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Спільні типи опису сервісів |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Формування пакетів, коди операцій і типи потоків |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Явні мережеві імена завдань, спільні для Titan і браузерних вузлів, щоб мініфіковані збірки зберігали імена маршрутизації |
| `RemoteSubscriptions` | Спільний координатор підписок на рівні з’єднання, який використовують `RemotePeer` у Titan і `WebSocketPeer` у браузері: об’єднує паралельних слухачів в один віддалений виклик `subscribe`, підтверджує вхідні пакети `emit`, що надходять до прийняття, і ставить у чергу до `1000` очікуваних подій (`maxQueued`) для впорядкованого відтворення, відкидає події в черзі у разі відмови, спрямовує помилки відтворення до `onReplayError`, а також очищає й відхиляє очікувані операції при роз’єднанні |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Таксономія помилок, декодування HTTP-відповідей з помилками та допоміжні функції затримки `Retry-After`, спільні для обох сторін |
| `TitanError`, `AggregateError`, `ErrorPool` | Структуровані помилки (`TitanError.responseStatus` зберігає необроблений статус HTTP-транспорту окремо від зіставленого `httpStatus` і виключається з мережевих конвертів RPC) |
| `createError`, `ensureError`, `isErrorCode` | Створення та звуження типів помилок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Класифікація помилок для клієнтського коду й транспортів |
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

Пакет не має залежностей часу виконання. Це більше, ніж набір числових констант: визначення сервісів, структури пакетів та ієрархія помилок також є спільними. Точний перелік експортів у поточному дереві вихідного коду дивіться в [індексі API](./api-index.mdx).

Сумісний пакет не встановлює автентифікацію і не перевіряє бізнес-навантаження. Залишайте ці завдання на їхніх задокументованих межах. Не надавайте приватних значень наявному коду операції; обидва вузли мають узгоджувати будь-яке розширення протоколу.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Експорт | Відповідальність |
| --- | --- |
| `HttpCacheManager` | Спільні механізми HTTP-кешу: покоління `scope`, що змінюється при `clear()`, об’єднання одночасних запитів (single-flight) у `getShared()` за політикою із запобіжником життєздатності `canContinue`, `captureEntry()`, витіснення за порядком запису з урахуванням `maxEntries` + `maxSizeBytes` (із пропуском окремих завеликих записів), а також від’єднання запитів, що виконуються, при інвалідації |
| `RetryManager` | Повторні спроби та автоматичний вимикач (circuit breaker) зі змінним вікном: вимагає `idempotent: true` для HTTP `429`, а також `408`, `5xx`, скидань з’єднання та тайм-аутів (дотримуючись `retryDelayFloorMs` аж до `maxDelay` і `2_147_483_647` мс), перевіряє межі таймера з викиданням `RangeError`, ізолює винятки спостерігачів та обмежує напіввідкриті пробні запити |
| `QueryBuilder` | Послідовне (fluent) налаштування запитів: фіксує знімок параметрів і клонує `methodInput` для повторних спроб або фонових оновлень `.background(interval)`, відхиляє поєднання `.optimistic()` + `.background()`, обмежує область дії `.dedupe(intentId)` за транспортом/областю кешу/сервісом/методом/наміром/оптимістичністю (ніколи не дедуплікуючи оптимістичні записи лише за ключем кешу) та застосовує `.invalidateOn(tags)` у разі успіху |
| `ConfigurableProxy` | Послідовне (fluent) налаштування запитів навколо виконавця |
| `IHttpRequestExecutor` | Контракт адаптера для виконання налаштованого запиту |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типи запитів, спільні для адаптерів |
| `HttpCoreLogger` | Мінімальний контракт журналювання |

Супутні типи включають `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` та `QueryOptions`. Ця точка входу не експортує `RequestBatcher`.

Надавайте перевагу [HTTP-інтерфейсу браузерного клієнта](../frontend/netron/browser.md), якщо ви не реалізуєте виконавець. Визначте відповідальність за інвалідацію кешу, скасування та вивільнення ресурсів. Повторюйте запит із побічними ефектами лише тоді, коли це дозволяє контракт ідемпотентності операції.

## Оновлюйте сервер і клієнт усвідомлено {#upgrade-server-and-client-deliberately}

Фіксуйте залежності застосунку та зберігайте lock-файл. Виконайте компіляцію відносно цільового контракту, а потім перевірте реальний виклик і повний цикл передавання помилки. Уже розгорнуті клієнти не отримують новий контракт після повторної збірки сервера. Дивіться [сумісність](./compatibility.md) і [серіалізацію](../titan/netron/serialization.md).
