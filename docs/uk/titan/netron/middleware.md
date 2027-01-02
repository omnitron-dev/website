---
sidebar_position: 3
id: "uk/titan/netron/middleware"
slug: "/uk/docs/titan/netron/middleware"
title: "Проміжне ПЗ для RPC"
description: "Обгортання кожного виклику для наскрізних завдань."
locale: "uk"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# Проміжне ПЗ для RPC {#rpc-middleware}

Проміжне ПЗ для RPC обгортає виклики Netron через HTTP. Воно виконується на стороні сервера навколо диспетчеризації. Використовуйте його для наскрізних завдань, що застосовуються уніфіковано — перевірки автентифікації, обмеження частоти запитів, трасування, журналювання, збирання метрик.

Проміжне ПЗ є **можливістю HTTP-транспорту**. Конвеєр міститься в `netron/transport/http/middleware/`, а фактичним інтерфейсом є клас `MiddlewarePipeline` (`MiddlewarePipeline` у `netron/transport/http/middleware/pipeline.ts`) — інтерфейсу `INetronMiddleware` та методу `netron.use()` не існує. Постійні транспорти (WebSocket / TCP / Unix) **не** створюють екземпляр цього конвеєра. Під час диспетчеризації пакетів вони викликають ту саму функцію авторизації виклику, яку використовує проміжне ПЗ автентифікації HTTP: зареєстровані ACL, оголошені вимоги методів та необов'язкову заборону за замовчуванням (default-deny). Обгортка виклику отримує результуючий контекст повноважень. Отже, наведені на цій сторінці патерни застосовуються під час обслуговування через HTTP. (Незалежний від транспорту тип *контексту*, що використовується нижче, `NetronMiddlewareContext`, визначено один раз як `NetronMiddlewareContext` у `netron/transport/http/middleware/types.ts` і повторно використано в HTTP-специфічному розширенні.)

> Не плутайте з **проміжним ПЗ DI**, яке обгортає розв'язання залежностей у контейнері. Докладніше про відмінність див. у розділі [Проміжне ПЗ DI](../di/middleware.md).

## Функція проміжного ПЗ {#the-middleware-function}

Проміжне ПЗ — це звичайна функція, а не клас із методом `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) містить:

- `peer` — екземпляр `LocalPeer | RemotePeer`, що обробляє виклик.
- `serviceName` / `methodName` — назва сервісу та методу, що викликаються.
- `input` — вхідні дані виклику; `result` — повернуте значення (встановлюється навколо `next()`).
- `error` — встановлюється, якщо під час диспетчеризації було викинуто помилку.
- `metadata` — структура `Map<string, unknown>` для даних конкретного виклику; тут зберігаються контекст автентифікації та заголовок авторизації (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — необов'язковий `AbortSignal` та локальний дедлайн виклику `performance.now()`, спільні з `getCurrentInvocationContext()`.
- `skipRemaining` — установіть `true`, щоб передчасно завершити виконання решти поточного етапу.

HTTP-специфічний тип `HttpMiddlewareContext` розширює цей контекст полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` викликає наступне проміжне ПЗ лише в межах **того самого етапу** — `HttpServer` виконує `PRE_PROCESS`, `PRE_INVOKE`, диспетчеризацію методу, `POST_INVOKE`, `POST_PROCESS` і `ERROR` як окремі проходи конвеєра, тому `next()` ніколи не обгортає безпосередню диспетчеризацію методу. Функція повертає `Promise<void>` (для корисного навантаження HTTP-відповіді `HttpServer` серіалізує `(ctx as { output?: unknown }).output`, а не `ctx.result`).

## Реєстрація проміжного ПЗ {#registering-middleware}

Проміжне ПЗ реєструється в об'єкті `MiddlewarePipeline` HTTP-сервера (`httpServer.globalPipeline`), а не в `Netron`. Конвеєр надає такі методи:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Кожна реєстрація приймає необов'язковий об'єкт `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) та значення `MiddlewareStage`. На практиці HTTP-сервер підключає власні стандартні компоненти (ідентифікатор запиту, видобування токена, `NetronAuthMiddleware`); код ініціалізації застосунку додає власне проміжне ПЗ там, де конструюється транспорт.

## Етапи та порядок виконання {#stages-and-order}

Конвеєр виконується у п'ять **етапів** (`MiddlewareStage`), а в межах етапу проміжне ПЗ впорядковується за `priority` (менше значення виконується раніше, за замовчуванням `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — найперший етап; тут HTTP-сервер реєструє генерацію ідентифікатора запиту та видобування токена.
- **`PRE_INVOKE`** — перед виконанням методу; сюди належать автентифікація/авторизація (`NetronAuthMiddleware`), обмеження частоти запитів та валідація.
- **`POST_INVOKE` / `POST_PROCESS`** — після диспетчеризації; формування відповіді, стиснення, журналювання.
- **`ERROR`** — виконується, коли на одному з етапів виникає виняток.

Розміщуйте легші перевірки перед ресурсомісткими (наприклад, перевірку обмеження частоти запитів перед складним парсингом), призначаючи їм нижче значення `priority`.

## Власне проміжне ПЗ — вимірювання часу {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan також постачає готові фабрики проміжного ПЗ у просторах імен `NetronBuiltinMiddleware` та `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Простір імен | Готові допоміжні функції проміжного ПЗ |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (а також псевдоніми `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Політика на рівні методу через декоратори {#per-method-policy-via-decorators}

Декоратори методів (`@Auth`, `@RateLimit`, `@Cache`) з `@omnitron-dev/titan/decorators` **не** є класами проміжного ПЗ — вони записують `reflect-metadata` безпосередньо в метод (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (і `@Public({ auth })`)** застосовується автоматично проміжним ПЗ автентифікації HTTP у Netron та вбудованим шляхом диспетчеризації для WebSocket / TCP / Unix.
- **`@RateLimit` та `@Cache` з `@omnitron-dev/titan/decorators`** у версії `v0.4.48` лише додають метадані — диспетчер Netron **не** застосовує їх автоматично. Для обмеження частоти запитів на рівні окремого методу використовуйте `@RateLimit` із [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) або `BuiltInPolicies.rateLimit` усередині `@Auth({ policies })`; для лімітів на рівні всього слухача налаштуйте `TransportRequestLimiter` / `options.rateLimit` на транспортному сервері.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Політику авторизації також можна вказати безпосередньо в самому декораторі `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Обмеження дії проміжного ПЗ певними методами {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не існує. Щоб обмежити (або виключити) дію проміжного ПЗ, використовуйте фільтри реєстрації в `MiddlewareConfig` — `services` / `methods` (список рядків або `RegExp`) та `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Вбудоване проміжне ПЗ автентифікації (`createAuthMiddleware` / `NetronAuthMiddleware`) також приймає параметри `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а будь-яке проміжне ПЗ може встановити `ctx.skipRemaining`, щоб передчасно завершити виконання решти свого етапу (перевіряється конвеєром через `ctx.skipRemaining` у `MiddlewarePipeline`).

## Модифікація запиту {#modifying-the-request}

У версії `v0.4.48` метод `HttpServer.invokeMethod` валідує `message.input` після завершення `PRE_PROCESS` і `PRE_INVOKE`, перезаписує `ctx.input` і передає провалідовані дані обробнику сервісу — тому зміна `ctx.input` у проміжному ПЗ **не** потрапить до методу сервісу. Щоб передати похідні дані запиту далі конвеєром, додайте їх у `ctx.metadata`; щоб нормалізувати або обрізати пробіли в аргументах RPC, застосуйте схему Zod `.transform(...)` у контракті або виконайте нормалізацію всередині обробника:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Модифікація відповіді {#modifying-the-response}

Реєструйте проміжне ПЗ для формування відповіді на етапі `MiddlewareStage.POST_INVOKE` (або `POST_PROCESS`). `HttpServer` серіалізує в HTTP-відповідь поле `(ctx as { output?: unknown }).output` (а не `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Це корисно для обгорток відповіді, додавання версії та приховування конфіденційних даних.

## Перехоплення помилок {#error-interception}

Оскільки етап `PRE_INVOKE` завершується до диспетчеризації, конструкція `try { await next(); } catch` у `PRE_INVOKE` не перехоплює винятки обробника. Натомість `HttpServer` записує перехоплену помилку `TitanError` у `ctx.error` та запускає етап `MiddlewareStage.ERROR` для журналювання, метрик і сповіщень (HTTP-відповідь усе одно формується з початкової перехопленої `TitanError`, тому у версії `v0.4.48` етап `MiddlewareStage.ERROR` лише спостерігає за помилками, а не змінює тіло відповіді):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Антипатерни {#anti-patterns}

- **Виклик `next()` більше одного разу.** Результат є невизначеним. Частина проміжного ПЗ у ланцюжку виконається двічі; клієнт може отримати дві відповіді або пошкоджену відповідь.
- **Пропуск `next()` за умовою.** Якщо ви обходите виконання методу, необхідно сформувати повернуте значення. Обхід є правильним патерном для проміжного ПЗ кешування (повернення кешованого значення); для перевірок доступу (guards) натомість викидайте помилку.
- **Тривала асинхронна робота.** Кожне проміжне ПЗ збільшує тривалість виклику. Робіть проміжне ПЗ швидким або виконуйте роботу асинхронно після повернення `next()` (наприклад, асинхронне журналювання).
- **Спільне використання стану між проміжним ПЗ через глобальні змінні.** Використовуйте `ctx.metadata` — воно ізольоване та прив'язане до конкретного виклику.
