---
id: "uk/reference/protocol"
slug: "/uk/docs/reference/protocol"
title: "Протокол і HTTP-примітиви"
description: "Спільні мережеві контракти та HTTP-механізми, що використовуються сервером і браузерними клієнтами."
locale: "uk"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Протокол і HTTP-примітиви {#protocol-and-http-primitives}

Два пакети містять визначення, спільні для Titan і браузерного клієнта.
Більшість застосунків використовують високорівневі API
[сервера](../titan/netron.md) та [клієнта](../frontend/netron/browser.md).
Ці пакети стають важливими під час створення адаптера, інспектування мережевого
контракту або діагностики сумісності.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Група експортів | Призначення |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Єдине джерело істини для типізованих сервісних контрактів, спільних для `@Service(...)`, `netron-browser` і `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерація ідентифікаторів та їхній мережевий ліміт |
| `Definition`, `Reference` | Визначення сервісів і віддалені посилання |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Спільні типи опису сервісів |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Формування пакетів, коди операцій і типи потоків |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Таксономія помилок, декодування HTTP-відповідей із помилками та допоміжні функції затримки `Retry-After`, спільні для обох сторін |
| `TitanError`, `AggregateError`, `ErrorPool` | Структуровані збої (`TitanError.responseStatus` зберігає необроблений статус HTTP-транспорту окремо від зіставленого `httpStatus` і виключається з мережевих конвертів RPC) |
| `createError`, `ensureError`, `isErrorCode` | Створення та звуження типів помилок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Класифікація помилок для викликачів і транспортів |
| `getErrorName`, `getDefaultMessage` | Стабільні назви та резервні описи |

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
також є спільними. Точний перелік експортів у поточному дереві
вихідного коду дивіться в [індексі API](./api-index.mdx).

Сумісний пакет не встановлює автентифікацію й не валідує
бізнес-навантаження. Залишайте ці задачі на їхніх задокументованих межах.
Не надавайте приватних значень наявним кодам операцій; будь-яке
розширення протоколу має бути узгоджене обома сторонами.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Експорт | Відповідальність |
| --- | --- |
| `HttpCacheManager` | Спільні механізми HTTP-кешу: `scope` покоління, що оновлюється під час `clear()`, об'єднання одночасних запитів (single-flight coalescing) у `getShared()` за збігом політики із захистом живості `canContinue`, `captureEntry()`, витіснення за порядком запису `maxEntries` + `maxSizeBytes` (із пропуском окремих надвеликих записів) та від'єднання незавершених запитів під час інвалідації |
| `RetryManager` | Повторні спроби та автоматичний вимикач із ковзним вікном: вимагає `idempotent: true` для HTTP `429`, а також для `408`, `5xx`, скидань і тайм-аутів (дотримуючись `retryDelayFloorMs` до `maxDelay` та `2_147_483_647` мс), перевіряє межі таймера з `RangeError`, ізолює винятки спостерігачів і обмежує напіввідкриті зондувальні запити |
| `QueryBuilder` | Плавна конфігурація запитів: знімає зліпок параметрів і клонує `methodInput` для повторних спроб або фонового оновлення `.background(interval)`, відхиляє поєднання `.optimistic()` + `.background()`, обмежує `.dedupe(intentId)` областю transport/cache-scope/service/method/intent/optimistic (ніколи не дедуплікуючи оптимістичні записи лише за ключем кешу) та застосовує `.invalidateOn(tags)` у разі успіху |
| `ConfigurableProxy` | Плавна конфігурація запиту навколо виконавця |
| `IHttpRequestExecutor` | Контракт адаптера для виконання налаштованого запиту |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типи запитів, спільні для адаптерів |
| `HttpCoreLogger` | Мінімальний контракт журналювання |

Супутні типи включають `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` і `QueryOptions`.
Ця точка входу не експортує `RequestBatcher`.

Надавайте перевагу [HTTP-інтерфейсу браузерного клієнта](../frontend/netron/browser.md),
якщо ви не реалізуєте виконавець. Визначте відповідальність за інвалідацію
кешу, скасування та вивільнення ресурсів. Повторюйте запит із побічними
ефектами лише тоді, коли це дозволяє контракт ідемпотентності операції.

## Оновлюйте сервер і клієнт зважено {#upgrade-server-and-client-deliberately}

Фіксуйте залежності застосунку та зберігайте lockfile. Виконуйте компіляцію
відносно цільового контракту, а потім перевіряйте реальний виклик і повний цикл
проходження помилки. Уже розгорнуті клієнти не отримують новий контракт після
перезбірки сервера. Дивіться [сумісність](./compatibility.md) і
[серіалізацію](../titan/netron/serialization.md).
