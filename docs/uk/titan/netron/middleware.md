---
sidebar_position: 3
id: "uk/titan/netron/middleware"
slug: "/uk/docs/titan/netron/middleware"
title: "Проміжне ПЗ RPC"
description: "Обгортання окремих викликів для наскрізної функціональності."
locale: "uk"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Проміжне ПЗ RPC {#rpc-middleware}

Проміжне ПЗ RPC обгортає виклики Netron через HTTP. Воно виконується на боці
сервера навколо диспетчеризації. Використовуйте його для наскрізної функціональності,
що застосовується однаково для всіх викликів — перевірок автентифікації, обмеження
частоти запитів, трасування, журналювання, метрик.

Проміжне ПЗ є **можливістю HTTP-транспорту**. Конвеєр розташований у
`netron/transport/http/middleware/`, а реальним програмним інтерфейсом є клас
`MiddlewarePipeline` (`MiddlewarePipeline` у `netron/transport/http/middleware/pipeline.ts`) —
інтерфейсу `INetronMiddleware` і методу `netron.use()` не існує. Постійні
транспорти (WebSocket / TCP / Unix) **не** створюють екземпляр цього конвеєра.
Під час диспетчеризації пакета вони викликають ту саму функцію авторизації виклику,
яку використовує проміжне ПЗ HTTP-автентифікації: зареєстровані списки контролю
доступу (ACL), оголошені вимоги методів та опційну політику заборони за замовчуванням.
Обгортка виклику отримує результуючий контекст повноважень. Отже, шаблони на цій
сторінці застосовуються, коли ви обслуговуєте запити через HTTP. (Незалежний від
транспорту тип *контексту*, що використовується нижче, `NetronMiddlewareContext`,
визначений одноразово як `NetronMiddlewareContext` у
`netron/transport/http/middleware/types.ts` і повторно використовується в
HTTP-специфічному розширенні.)

> Не плутайте з **проміжним ПЗ DI**, яке обгортає розв'язання залежностей
> контейнера. Відмінність дивіться в розділі [Проміжне ПЗ DI](../di/middleware.md).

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

- `peer` — `LocalPeer | RemotePeer`, що обробляє виклик.
- `serviceName` / `methodName` — що саме викликається.
- `input` — вхідні дані виклику; `result` — повернене значення (встановлюється навколо `next()`).
- `error` — встановлюється, якщо диспетчеризація викинула помилку.
- `metadata` — `Map<string, unknown>` для даних окремого виклику; тут
  зберігаються контекст автентифікації та заголовок авторизації
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — встановіть `true`, щоб перервати виконання решти етапу.

HTTP-специфічний `HttpMiddlewareContext` розширює цей контекст полями `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` викликає наступну функцію проміжного ПЗ (або диспетчеризацію). Вона
повертає `Promise<void>` — повертати результат не потрібно; натомість читайте
та записуйте `ctx.result`.

## Реєстрація проміжного ПЗ {#registering-middleware}

Проміжне ПЗ реєструється в `MiddlewarePipeline` HTTP-сервера, а не в `Netron`.
Конвеєр надає:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Кожна реєстрація приймає опційний `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) та
`MiddlewareStage`. На практиці HTTP-сервер підключає власні стандартні
обробники (ідентифікатор запиту, видобування токена, `NetronAuthMiddleware`);
код початкового завантаження застосунку додає власне проміжне ПЗ там, де
конструює транспорт.

## Етапи та порядок виконання {#stages-and-order}

Конвеєр виконується у п'ять **етапів** (`MiddlewareStage`), а в межах одного
етапу проміжне ПЗ впорядковується за `priority` (менше значення виконується
раніше, за замовчуванням `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — найперший етап; тут HTTP-сервер реєструє ідентифікатор
  запиту та видобування токена.
- **`PRE_INVOKE`** — перед виконанням методу; тут місце для автентифікації/авторизації
  (`NetronAuthMiddleware`), обмеження частоти запитів та валідації.
- **`POST_INVOKE` / `POST_PROCESS`** — після диспетчеризації; формування
  відповіді, стиснення, журналювання.
- **`ERROR`** — виконується, коли на якомусь етапі виникає виняток.

Розміщуйте дешевші перевірки перед дорожчими (наприклад, перевірку ліміту
запитів перед важким парсингом), задаючи їм менше значення `priority`.

## Власне проміжне ПЗ — вимірювання часу {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan також постачає готові фабрики проміжного ПЗ у `NetronBuiltinMiddleware`
та `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Простір імен | Готові допоміжні функції проміжного ПЗ |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Політика на рівні методу через декоратори {#per-method-policy-via-decorators}

Декоратори методів (`@Auth`, `@RateLimit`, `@Cache`) **не** є класами
проміжного ПЗ — вони записують `reflect-metadata` на метод
(декоратор `Auth` у `decorators/core.ts`, `:805`, `:822`, що зберігає `METHOD_AUTH` /
`METHOD_RATE_LIMIT` / `METHOD_CACHE`). Проміжне ПЗ автентифікації (а в
WS/TCP — вбудований шлях диспетчеризації) зчитує ці метадані та застосовує їх:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Ту саму політику можна задати безпосередньо в самому `@Public`
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
окремі декоратори просто дають змогу візуально розділити ці аспекти.

У будь-якому разі перевірка виконується *всередині* кроку автентифікації або
обмеження частоти в конвеєрі (або безпосередньо під час диспетчеризації у WS/TCP) —
окремого екземпляра проміжного ПЗ для кожного методу не створюється. Основну
роботу виконує глобальний крок (валідація токена, визначення користувача), а
метадані декоратора надають конкретну політику.

## Обмеження дії проміжного ПЗ конкретними методами {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не існує. Щоб обмежити (або виключити) проміжне ПЗ,
використовуйте фільтри реєстрації в `MiddlewareConfig` — `services` /
`methods` (список рядків або `RegExp`) та `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Вбудоване проміжне ПЗ автентифікації (`createAuthMiddleware` /
`NetronAuthMiddleware`) також приймає параметри `skipServices` / `skipMethods`
(`AuthMiddlewareOptions`), і будь-яке проміжне ПЗ може встановити
`ctx.skipRemaining`, щоб перервати виконання решти свого етапу (конвеєр враховує
це через `ctx.skipRemaining` у `MiddlewarePipeline`).

## Зміна запиту {#modifying-the-request}

Проміжне ПЗ може змінювати `ctx.input` перед викликом `next()` — наприклад,
нормалізувати вхідні дані або додавати похідні дані:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Вносьте зміни обережно. Для правил щодо вмісту краще підходить валідація на
рівні окремого методу; проміжне ПЗ має виконувати наскрізні перетворення
(нормалізацію, обрізання пробілів, приведення до канонічної форми).

## Зміна відповіді {#modifying-the-response}

`next()` запускає диспетчеризацію й заповнює `ctx.result`; перетворіть результат після:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Корисно для обгорток відповіді, додавання версії або приховування чутливих даних.

## Перехоплення помилок {#error-interception}

Помилки диспетчеризації виникають як виняток із `next()` (і також записуються
в `ctx.error`). Типовий шаблон:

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

Уникайте приглушення помилок. Помилки, які проміжне ПЗ приховує, перетворюються
на тихі збої; клієнт бачить успішну відповідь без реального результату.

## Антипатерни {#anti-patterns}

- **Виклик `next()` більше одного разу.** Результат не визначений.
  Деякі функції проміжного ПЗ у ланцюжку виконаються двічі; клієнт може
  отримати дві відповіді або пошкоджену відповідь.
- **Пропуск `next()` за умовою.** Якщо ви обходите виклик методу, ви повинні
  сформувати значення для повернення. Обхід є правильним підходом для
  проміжного ПЗ кешування (повернення кешованого значення); для перевірок
  доступу (guards) натомість викидайте помилку.
- **Тривала асинхронна робота.** Кожне проміжне ПЗ збільшує тривалість
  виклику. Тримайте проміжне ПЗ швидким або виконуйте роботу асинхронно після
  повернення `next()` (наприклад, асинхронне журналювання).
- **Спільний стан між функціями проміжного ПЗ через глобальні змінні.**
  Використовуйте `ctx.metadata` — цей об'єкт ізольований для кожного окремого виклику.
