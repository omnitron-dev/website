---
sidebar_position: 8
id: "ru/auth/token-issuance"
slug: "/ru/docs/auth/token-issuance"
title: "Выдача токенов и транспорты"
description: "Выберите, как подписанный токен доставляется клиенту Netron и как сервер проверяет его при последующих запросах."
locale: "ru"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Выдача токенов и транспорты {#token-issuance-transports}

То, куда отправляются токены после успешного входа, — это решение **транспорта**, а не сервиса. Один и тот же обработчик `signin` работает независимо от того, передаются ли токены в теле ответа для сохранения на клиенте или в `HttpOnly`-cookie, которые клиент никогда не видит.

Код сервиса определяет, *что* именно выдать; настроенный `ITokenTransport` решает, *как* это доставить клиенту.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Для конфигураций приложений, использующих `@omnitron-dev/titan-auth`, пакет также экспортирует `createOmniCookieTransport` и `createOmniCompositeCookieBearer`, каждая из которых возвращает `{ transport, csrf, accessCookieName }` (с немедленным отказом, если в production задано `secure: false`, и автоматическим применением префикса `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — в production-режиме HTTPS с привязкой к конкретному хосту). Используйте `issueCookie` и `clearCookie` для вспомогательных cookie, не содержащих токены, а `readRequestOrigin` — для проверки источника (`Origin`) входящего запроса внутри обработчиков.

## Выдача {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Возвращайте токены в теле ответа так, как показано выше, даже в режиме cookie. **Режим cookie удаляет их из тела перед сериализацией**; режим bearer оставляет тело без изменений. В этом и заключается смысл единого обработчика для обоих режимов: обработчик, который не возвращает токены в теле, нельзя переключить на bearer, а обработчик без `issueTokens` нельзя переключить на cookie.

`issueTokens` идемпотентна: побеждает последний вызов в рамках запроса.

## Очистка {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Режим cookie отправляет `Max-Age=0` для каждой зарегистрированной cookie. В режиме bearer ничего не происходит — клиент очищает своё хранилище самостоятельно.

## Чтение cookie обратно {#reading-a-cookie-back}

`readRequestCookie(name)` считывает значение из **заголовка `Cookie` текущего запроса** и возвращает `null`, если сам заголовок или нужная cookie отсутствуют. Это единственный поддерживаемый способ для сервисного кода получить значение, которое клиент не передавал в теле запроса:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Такой порядок резервного поиска выбран намеренно. Явное значение в теле имеет приоритет, чтобы тот же обработчик обслуживал bearer-клиента; cookie используется для клиента в режиме cookie, чьё тело запроса пусто.

## Как определяется контекст {#how-the-context-is-found}

Оба вспомогательных метода используют `AsyncLocalStorage` для доступа к метаданным текущего запроса, поэтому методу с `@Public` **не** обязательно принимать аргумент контекста фреймворка. HTTP-транспорт открывает этот контекст вокруг каждого вызова обработчика.

Вне такого контекста — например, в модульном тесте, вызывающем вспомогательную функцию напрямую, или в middleware со своим собственным контекстом — передавайте контекст явно:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Вызов любой из этих функций без внешнего контекста и без явно переданного контекста **выбрасывает исключение** с указанием обоих способов исправления. Она не бездействует молча, что при выходе из системы привело бы к ситуации, когда пользователь считает сессию завершённой, хотя она осталась открытой.

## Транспорты {#the-transports}

По умолчанию `Netron.tokenTransport` использует `BearerTokenTransport`.

| Транспорт   | `usesCookies` | `extract` читает        | `issue` записывает                   |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | заголовок `Authorization` | ничего — токены передаются в теле ответа |
| `cookie`    | `true`        | заголовок `Cookie`      | `Set-Cookie` и удаляет токены из тела |
| `composite` | `true` (если хотя бы один участник использует cookie) | cookie или bearer в зависимости от запроса | выбирает **один** канал на запрос через `isBrowserRequest(req)`: браузерные запросы (присутствует `Origin` или `Sec-Fetch-Site`, либо `req === undefined`) получают только `Set-Cookie` с очищенным телом; небраузерные клиенты (CLI, мобильные приложения, сервер-сервер) получают только тело bearer без cookie |

`usesCookies` — не формальность: **на него опираются две middleware** — `createCsrfMiddleware` (проверка CSRF по схеме double-submit) и `createOriginMiddleware` (проверка по списку разрешённых `Origin`). Обе пропускают проверку, если значение равно `false`, исходя из того, что bearer-клиент ничего не прикрепляет автоматически и не может быть принуждён к действию вредоносной страницей. Транспорт, передающий cookie без объявления этого флага, тем самым незаметно отключил бы обе защиты.

`CompositeTokenTransport` предназначен для обслуживания **браузеров через cookie и небраузерных клиентов (CLI, мобильных приложений, сервисов) через bearer на одном и том же эндпоинте** — а не для миграции существующей браузерной страницы с bearer (браузерные запросы всегда идут по ветке cookie, и токены удаляются из тела ответа). Он возвращает `usesCookies: true`, если хотя бы один из входящих в него транспортов использует cookie, чтобы защиты CSRF и `Origin` оставались активными.

## CSRF состоит из двух частей, и обе необязательны {#csrf-is-two-pieces-and-both-are-optional}

Режим cookie не включает защиту от CSRF сам по себе. Необходимо настроить два компонента, и оба по умолчанию отсутствуют:

1. менеджер `csrf` в `CookieTokenTransport`, который заставляет `issue()` выдавать CSRF-cookie (доступную для чтения клиентским JS, в отличие от auth-cookie) при каждом входе и обновлении токенов, а также очищать её при выходе;
2. `createCsrfMiddleware(...)`, установленная на сервере, которая принудительно проверяет схему double-submit для защищённых RPC.

| `csrf` у транспорта | middleware | результат |
| --- | --- | --- |
| задан | установлена | защищено |
| задан | отсутствует | CSRF-cookie выдаётся, но её никто не проверяет |
| отсутствует | установлена | **каждый запрос с аутентификацией по cookie отклоняется** — cookie никогда не выдаётся для отправки, поэтому проверка всегда завершается ошибкой |
| отсутствует | отсутствует | **защиты от CSRF нет**, и ничего об этом не предупреждает |

Третья строка падает громко и сразу — это хороший сценарий. За четвёртой нужно следить особенно внимательно: развёртывание в режиме cookie без обоих компонентов работает идеально до тех пор, пока кто-нибудь не направит на него вредоносную страницу.

Сама middleware работает по принципу fail-closed, но есть две детали конфигурации, которые вы должны связать явно:

1. **Согласуйте `accessCookieName` в production (как для CSRF, так и для Origin middleware):**
   и `createCsrfMiddleware`, и `createOriginMiddleware` по умолчанию используют для `accessCookieName` значение `'omni_access'`, тогда как `createOmniCookieTransport()` и `createOmniCompositeCookieBearer()` добавляют префикс `'__Host-omni_access'` в production-режиме HTTPS с привязкой к конкретному хосту. Если `accessCookieName` не совпадает с cookie, которую фактически устанавливает ваш транспорт, обе middleware считают каждый запрос не содержащим cookie — **незаметно обходя проверки и CSRF, и Origin**. Всегда извлекайте `{ transport, csrf, accessCookieName }` из фабрики и передавайте один и тот же `accessCookieName` в обе middleware:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` принимает `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (по умолчанию `'omni_access'`) и
   `alwaysEnforce?: boolean`; при отсутствии `Origin` в браузерных запросах с аутентификацией по cookie срабатывает отказ по принципу fail-closed.
2. **Явно указывайте `exempt`:** по умолчанию `exempt` равен `[]` (ни один метод не освобождается от проверки автоматически). Явно перечислите неаутентифицированные методы, выдающие cookie (такие как вход, обновление токена и выход), если они должны принимать запросы до появления CSRF-cookie.

Запрос, у которого отсутствует объект `Request`, получает пустой набор заголовков вместо обхода проверки; при провале проверки выбрасывается `FORBIDDEN` и записывается лог `auth.csrf_violation` с указанием `Origin` и без байтов токена. Проверка пропускается только для bearer-транспортов, явно указанных в `exempt` методов и запросов, поступивших без соответствующей access-cookie (bearer-клиенты или анонимные вызовы).

## Что каждый режим предполагает от клиента {#what-each-mode-assumes-of-the-client}

Режим cookie означает, что браузер хранит учётные данные, которые JavaScript не может прочитать — в `localStorage` нет токена, который можно украсть, и приложению не нужно прикреплять токен вручную. Взамен запросам требуется защита от CSRF, поскольку теперь браузер прикрепляет учётные данные самостоятельно.

Режим bearer представляет собой обратный компромисс: клиент сам отвечает за хранение токена и отправку заголовка, а проверка CSRF не требуется, поскольку ничего не прикрепляется автоматически.
