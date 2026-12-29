---
sidebar_position: 3
id: "uk/titan/netron/middleware"
slug: "/uk/docs/titan/netron/middleware"
title: "Проміжне ПЗ RPC"
description: "Обгортання окремих викликів для наскрізної функціональності."
locale: "uk"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# Проміжне ПЗ RPC {#rpc-middleware}

Проміжне ПЗ RPC обгортає виклики Netron через HTTP. Воно виконується на боці сервера навколо диспетчеризації. Використовуйте його для наскрізної функціональності, що застосовується однорідно — перевірок автентифікації, обмеження частоти запитів, трасування, журналювання та метрик.

Проміжне ПЗ є **можливістю HTTP-транспорту**. Конвеєр розташований у `netron/transport/http/middleware/`, а реальним інтерфейсом є клас `MiddlewarePipeline` (`MiddlewarePipeline` у `netron/transport/http/middleware/pipeline.ts`) — інтерфейсу `INetronMiddleware` та методу `netron.use()` не існує. Постійні транспорти (WebSocket / TCP / Unix) **не** створюють екземпляр цього конвеєра. Під час диспетчеризації пакета вони викликають ту саму функцію авторизації виклику, яку використовує проміжне ПЗ автентифікації HTTP: зареєстровані ACL, оголошені вимоги методів та необов'язкову заборону за замовчуванням. Обгортка виклику отримує результуючий контекст повноважень. Отже, патерни на цій сторінці застосовуються тоді, коли ви обслуговуєте запити через HTTP. (Незалежний від транспорту тип *контексту*, що використовується нижче, `NetronMiddlewareContext`, визначено один раз як `NetronMiddlewareContext` у `netron/transport/http/middleware/types.ts` і повторно використано в HTTP-специфічному розширенні.)

> Не плутайте з **проміжним ПЗ DI**, яке обгортає розв'язання залежностей контейнера. Див. [Проміжне ПЗ DI](../di/middleware.md), щоб дізнатися про різницю.

## Функція проміжного ПЗ {#the-middleware-function}

Проміжне ПЗ — це звичайна функція, а не клас із `handle()`:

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

- `peer` — `LocalPeer | RemotePeer`, що обробляє виклик.
- `serviceName` / `methodName` — те, що викликається.
- `input` — вхідні дані виклику; `result` — повернене значення (встановлюється навколо `next()`).
- `error` — встановлюється, якщо диспетчеризація викинула виняток.
- `metadata` — `Map<string, unknown>` для даних окремого виклику; тут зберігаються контекст автентифікації та заголовок авторизації (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — встановіть `true`, щоб достроково завершити решту етапу.

HTTP-специфічний `HttpMiddlewareContext` розширює цей контекст полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` викликає наступне проміжне ПЗ (або диспетчеризацію). Воно повертає `Promise<void>` — результату для повернення немає; натомість зчитуйте/записуйте `ctx.result`.

## Реєстрація проміжного ПЗ {#registering-middleware}

Проміжне ПЗ реєструється в `MiddlewarePipeline` HTTP-сервера (`httpServer.globalPipeline`), а не в `Netron`. Конвеєр надає такі методи:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Кожна реєстрація приймає необов'язковий `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) та `MiddlewareStage`. На практиці HTTP-сервер підключає власні стандартні обробники (request-id, витягнення токена, `NetronAuthMiddleware`); код ініціалізації застосунку додає власне проміжне ПЗ там, де створюється транспорт.

## Етапи та порядок виконання {#stages-and-order}

Конвеєр виконується у п'ять **етапів** (`MiddlewareStage`), а в межах одного етапу проміжне ПЗ впорядковується за `priority` (менше значення виконується першим, за замовчуванням `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — найперший етап; HTTP-сервер реєструє тут request-id та витягнення токена.
- **`PRE_INVOKE`** — перед виконанням методу; тут місце для автентифікації/авторизації (`NetronAuthMiddleware`), обмеження частоти запитів та валідації.
- **`POST_INVOKE` / `POST_PROCESS`** — після диспетчеризації; формування відповіді, стиснення, журналювання.
- **`ERROR`** — виконується, коли на якомусь етапі виникає виняток.

Розміщуйте дешевші перевірки перед дорожчими (пошук обмеження частоти перед важким парсингом), задаючи їм менше значення `priority`.

## Власне проміжне ПЗ — вимірювання часу {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan також постачає готові фабрики проміжного ПЗ у `NetronBuiltinMiddleware` та `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Простір імен | Готові допоміжні засоби проміжного ПЗ |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (та псевдоніми `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Політика для окремих методів через декоратори {#per-method-policy-via-decorators}

Декоратори методів (`@Auth`, `@RateLimit`, `@Cache`) із `@omnitron-dev/titan/decorators` **не** є класами проміжного ПЗ — вони записують `reflect-metadata` на метод (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (та `@Public({ auth })`)** ЗАСТОСОВУЮТЬСЯ автоматично проміжним ПЗ автентифікації HTTP у Netron та вбудованим шляхом диспетчеризації для WebSocket / TCP / Unix.
- **`@RateLimit` та `@Cache` з `@omnitron-dev/titan/decorators`** у версії `v0.4.43` лише прикріплюють метадані — диспетчер Netron **не** застосовує їх автоматично. Для обмеження частоти запитів на рівні окремого методу використовуйте `@RateLimit` із [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) або `BuiltInPolicies.rateLimit` усередині `@Auth({ policies })`; для лімітів запитів на рівні всього слухача налаштуйте `TransportRequestLimiter` / `options.rateLimit` на сервері транспорту.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Політику авторизації також можна вказати безпосередньо в самому `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Обмеження дії проміжного ПЗ конкретними методами {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не існує. Щоб обмежити (або виключити) проміжне ПЗ, використовуйте фільтри реєстрації у `MiddlewareConfig` — `services` / `methods` (список рядків або `RegExp`) та `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Вбудоване проміжне ПЗ автентифікації (`createAuthMiddleware` / `NetronAuthMiddleware`) також приймає параметри `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а будь-яке проміжне ПЗ може встановити `ctx.skipRemaining`, щоб достроково завершити решту свого етапу (це обробляється конвеєром через `ctx.skipRemaining` у `MiddlewarePipeline`).

## Модифікація запиту {#modifying-the-request}

Проміжне ПЗ може змінювати `ctx.input` перед викликом `next()` — наприклад, для нормалізації вхідних даних або додавання похідних даних:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Змінюйте дані ощадливо. Для правил щодо вмісту краще підходить валідація на рівні методу; проміжне ПЗ має обробляти наскрізні перетворення (нормалізацію, обрізання пробілів, приведення до канонічної форми).

## Модифікація відповіді {#modifying-the-response}

`next()` виконує диспетчеризацію та заповнює `ctx.result`; перетворюйте його після цього:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Корисно для обгорток відповідей, проставляння версії, приховування конфіденційних даних.

## Перехоплення помилок {#error-interception}

Помилки диспетчеризації спливають як виняток із `next()` (а також записуються в `ctx.error`). Поширений патерн:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Уникайте приглушення помилок. Помилки, які проміжне ПЗ приховує, перетворюються на тихі збої; клієнт бачить успішну відповідь, що не містить реального результату.

## Антипатерни {#anti-patterns}

- **Виклик `next()` більше одного разу.** Результат невизначений. Деякі проміжні ПЗ у ланцюжку виконаються двічі; клієнт може отримати дві відповіді або пошкоджену відповідь.
- **Пропуск `next()` за умовою.** Якщо ви обходите метод, ви повинні сформувати повернене значення. Обхід — правильний патерн для проміжного ПЗ кешування (повернення кешованого значення); для захисників (guards) натомість викидайте помилку.
- **Тривала асинхронна робота.** Кожне проміжне ПЗ збільшує тривалість виклику. Тримайте проміжне ПЗ швидким або виконуйте роботу асинхронно після повернення `next()` (наприклад, асинхронне журналювання).
- **Спільний стан між проміжними ПЗ через глобальні змінні.** Використовуйте `ctx.metadata` — цей об'єкт ізольований для кожного окремого виклику.
