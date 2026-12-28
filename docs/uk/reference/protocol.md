---
id: "uk/reference/protocol"
slug: "/uk/docs/reference/protocol"
title: "Протокол та HTTP-примітиви"
description: "Спільні мережеві контракти та HTTP-механізми, які використовують сервер і браузерні клієнти."
locale: "uk"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Протокол та HTTP-примітиви {#protocol-and-http-primitives}

Два пакети містять визначення, спільні для Titan і браузерного клієнта.
Більшість застосунків використовують високорівневі API
[сервера](../titan/netron.md) та [клієнта](../frontend/netron/browser.md).
Ці пакети важливі під час створення адаптера, аналізу мережевого контракту
або діагностики сумісності.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Сімейство експортів | Призначення |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Типізовані контракти сервісів з єдиним джерелом істини, спільні для `@Service(...)`, `netron-browser` та `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Генерація ідентифікаторів та їхній мережевий ліміт |
| `Definition`, `Reference` | Визначення сервісів та віддалені посилання |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Спільні типи опису сервісів |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Конструювання пакетів, коди операцій і типи потоків |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Таксономія помилок і декодування HTTP-відповідей із помилками, спільні для обох сторін |
| `TitanError`, `AggregateError`, `ErrorPool` | Структуровані збої |
| `createError`, `ensureError`, `isErrorCode` | Створення та звуження типів помилок |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Класифікація для сторін виклику та транспортів |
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
констант: визначення сервісів, структури пакетів та ієрархія помилок також
є спільними. Перевірте [індекс API](./api-index.mdx), щоб дізнатися точні
експорти в поточному дереві вихідного коду.

Сумісний пакет не забезпечує автентифікацію і не валідує корисне
бізнес-навантаження. Залишайте ці задачі на їхніх задокументованих межах.
Не надавайте приватних значень наявним кодам операцій; обидві сторони мають
узгоджувати будь-яке розширення протоколу.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Експорт | Відповідальність |
| --- | --- |
| `HttpCacheManager` | Спільна механіка HTTP-кешування |
| `RetryManager` | Повторні спроби та поведінка circuit-breaker |
| `QueryBuilder` | Конфігурація запитів |
| `ConfigurableProxy` | Fluent-конфігурація запиту навколо виконавця |
| `IHttpRequestExecutor` | Контракт адаптера для виконання налаштованого запиту |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Типи запитів, спільні для адаптерів |
| `HttpCoreLogger` | Мінімальний контракт логування |

Супутні типи включають `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` та `QueryOptions`.
Ця точка входу не експортує `RequestBatcher`.

Надавайте перевагу [HTTP-інтерфейсу браузерного клієнта](../frontend/netron/browser.md),
якщо ви не реалізуєте виконавець. Визначте відповідальність за інвалідацію
кешу, скасування та вивільнення ресурсів. Повторюйте запит із побічними
ефектами лише тоді, коли це дозволяє контракт ідемпотентності операції.

## Оновлюйте сервер і клієнт усвідомлено {#upgrade-server-and-client-deliberately}

Фіксуйте залежності застосунку та зберігайте lockfile. Виконуйте компіляцію
з урахуванням цільового контракту, після чого перевіряйте реальний виклик
та повний цикл обробки помилки. Уже розгорнуті клієнти не отримують новий
контракт після перебудови сервера. Дивіться [сумісність](./compatibility.md)
та [серіалізацію](../titan/netron/serialization.md).
